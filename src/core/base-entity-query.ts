import { FindByFilterOptions } from "./structures/types/search.types";
import ModelUtils from "./model-utils";
import SearchUtils from "./search-utils";
import SearchResolver from "./search-resolver";
import { isNonEmptyArray } from "./utils/validation-utils";
import { logError } from "./utils/error-utils";
import { executeWithOrBatching, deduplicateResults } from "./query-utils";
import { executeInParallel } from "./utils/parallel-utils";
import { getPrismaInstance, isParallelEnabled, isPrismaConfigured } from "./config";
import { getDatabaseProviderCached, type DatabaseProvider } from "./utils/database-utils";
import { EntityPrismaModel } from "./structures/interfaces/entity.interface";
import { shouldDisableParallel } from "./utils/transaction-utils";
import { adaptNullConditions } from "./utils/null-condition-utils";

type ModelInfo = ReturnType<typeof ModelUtils.getModelInformationCached>;

const CHUNK_SIZE = 10000;

/** Values a list may hold in one query where the parameter limit is below a chunk */
const LIST_CHUNK_SIZES: Partial<Record<DatabaseProvider, number>> = {
    sqlserver: 2000
};

/** Values a negated list may hold on providers that accept fewer parameters than a chunk */
const NEGATED_CHUNK_SIZES: Partial<Record<DatabaseProvider, number>> = {
    sqlite: 900,
    sqlserver: 2000
};

/**
 * BaseEntityQuery - Helper class for query operations.
 * 
 * Provides optimized query methods for finding, counting, and deleting entities.
 * Extracted from BaseEntity to improve code organization and maintainability.
 * 
 * Features:
 * - Advanced filtering with search criteria
 * - Pagination support
 * - Nested relation includes
 * - Automatic chunking for large list conditions (>10k items)
 * - Parallel execution for improved performance
 * - Optimized OR batching for large condition sets
 */
export default class BaseEntityQuery {
    /**
     * Finds entities by applying filters, search criteria, pagination, and ordering.
     * 
     * Supports relation includes, boolean search trees, and automatic chunking for large list
     * conditions (>10k values). Automatically optimizes queries with large OR conditions using batching.
     *
     * @param filter - Plain equality filter, ANDed with the search tree
     */
    public static async findByFilter<TModel extends object>(
        entityModel: EntityPrismaModel<TModel>,
        getModelInformation: () => ModelInfo,
        filter: Partial<TModel>,
        options: FindByFilterOptions.Options = FindByFilterOptions.defaultOptions
    ): Promise<
        | FindByFilterOptions.PaginatedResponse<TModel>
        | TModel[]
        | TModel
        | null
    > {
        if (!entityModel) throw new Error("The model is not defined in the BaseEntity class.");

        let modelInfo: ModelInfo | null = null;
        try {
            modelInfo = getModelInformation();
        } catch (error) {
            logError("findByFilter - getModelInformation", error as Error, {
                modelName: entityModel.name
            });
        }

        let include: Record<string, unknown> | undefined;
        if (options.relationsToInclude) {
            if (options.relationsToInclude === "*" || isNonEmptyArray(options.relationsToInclude)) {
                const prismaInstance = entityModel.$parent;
                include = await ModelUtils.getIncludesTree(
                    entityModel.name!,
                    options.relationsToInclude,
                    0,
                    prismaInstance
                );
            }
        }

        const whereClauseBase = SearchUtils.applyDefaultFilters(
            filter as Record<string, unknown>,
            modelInfo
        ) as Record<string, unknown>;

        // A condition carrying more values than the database can take in a single IN list is
        // split into one query per chunk, and the results merged.
        const provider = options.search && isPrismaConfigured()
            ? getDatabaseProviderCached(getPrismaInstance())
            : null;
        const chunkPlan = options.search && provider
            ? SearchResolver.planChunks(
                options.search,
                LIST_CHUNK_SIZES[provider] ?? CHUNK_SIZE,
                NEGATED_CHUNK_SIZES[provider] ?? CHUNK_SIZE,
                modelInfo
            )
            : null;

        if (chunkPlan === null) {
            let whereClause: Record<string, unknown> = whereClauseBase;
            if (options.search) {
                whereClause = SearchUtils.applySearchFilter(
                    whereClause,
                    options.search,
                    modelInfo
                ) as Record<string, unknown>;
            }
            whereClause = adaptNullConditions(whereClause, modelInfo);

            const take: number | undefined = options.pagination?.take;
            const skip: number | undefined = options.pagination?.skip;
            const orderBy = options.orderBy;

            const whereKeys = Object.keys(whereClause);
            const hasOnlyOr = whereKeys.length === 1 && whereKeys[0] === "OR";

            let data: TModel[];
            let total = 0;

            if (
                hasOnlyOr &&
                Array.isArray((whereClause as any).OR) &&
                (whereClause as any).OR.length > 0
            ) {
                data = (await executeWithOrBatching<TModel & { id: unknown }>(
                    entityModel,
                    (whereClause as any).OR,
                    {
                        include,
                        parallel: options.parallel,
                        concurrency: options.concurrency
                    }
                )) as TModel[];

                const sorted = BaseEntityQuery.sortResults(data, orderBy);

                if (take !== undefined || skip !== undefined) {
                    total = sorted.length;
                    const startIndex = skip || 0;
                    const endIndex = take !== undefined ? startIndex + take : undefined;
                    data = sorted.slice(startIndex, endIndex);
                } else {
                    data = sorted;
                    total = data.length;
                }
            } else {
                const findManyQuery = entityModel.findMany({
                    where: whereClause,
                    include,
                    take,
                    skip,
                    orderBy
                });

                const countQuery =
                    take && skip !== undefined
                        ? entityModel.count({ where: whereClause })
                        : Promise.resolve(0);

                [data, total] = await Promise.all([findManyQuery, countQuery]);
            }

            if (options.onlyOne) return data[0] ?? null;

            if (take && skip !== undefined && options.pagination) {
                const { page, pageSize } = options.pagination;
                return {
                    total,
                    page,
                    pageSize,
                    data
                } as FindByFilterOptions.PaginatedResponse<TModel>;
            }

            return data;
        } else {
            const chunkWhereClauses = chunkPlan.searches.map(
                chunkSearch => adaptNullConditions(
                    SearchUtils.applySearchFilter(
                        whereClauseBase,
                        chunkSearch,
                        modelInfo
                    ) as Record<string, unknown>,
                    modelInfo
                )
            );

            const useParallel =
                options.parallel !== false &&
                isParallelEnabled() &&
                chunkWhereClauses.length > 1 &&
                !shouldDisableParallel();

            let combined: TModel[];

            if (chunkPlan.combination === "intersection") {
                let kept: TModel[] | undefined;
                for (const whereClause of chunkWhereClauses) {
                    const rows = (await entityModel.findMany({ where: whereClause, include })) as TModel[];
                    kept = kept ? BaseEntityQuery.intersectResults(kept, rows) : rows;
                }
                combined = kept ?? [];
            } else {
                let allResults: TModel[][];

                if (useParallel) {
                    const operations = chunkWhereClauses.map(
                        whereClause => () => entityModel.findMany({ where: whereClause, include })
                    );

                    const result = await executeInParallel(operations, {
                        concurrency: options.concurrency,
                        rateLimit: options.rateLimit
                    });

                    if (result.errors.length > 0) {
                        logError(
                            "findByFilter - parallel chunks",
                            new Error(`${result.errors.length} chunks failed`),
                            { failedCount: result.errors.length }
                        );
                        throw result.errors[0].error;
                    }

                    allResults = result.results as TModel[][];
                } else {
                    const queryPromises = chunkWhereClauses.map(
                        whereClause => entityModel.findMany({ where: whereClause, include })
                    );

                    allResults = (await Promise.all(queryPromises)) as TModel[][];
                }

                combined = deduplicateResults(
                    ([] as TModel[]).concat(...allResults) as (TModel & { id: unknown })[]
                ) as TModel[];
            }

            const sorted = BaseEntityQuery.sortResults(combined, options.orderBy);

            const take: number | undefined = options.pagination?.take;
            const skip: number | undefined = options.pagination?.skip;
            const start = skip ?? 0;
            const data = take !== undefined || skip !== undefined
                ? sorted.slice(start, take !== undefined ? start + take : undefined)
                : sorted;

            if (options.onlyOne) return data[0] ?? null;

            if (take && skip !== undefined && options.pagination) {
                const { page, pageSize } = options.pagination;
                return {
                    total: sorted.length,
                    page,
                    pageSize,
                    data
                } as FindByFilterOptions.PaginatedResponse<TModel>;
            }

            return data;
        }
    }

    /**
     * Keeps the records of the first set that are also in the second, in their order
     */
    private static intersectResults<TModel extends object>(kept: TModel[], rows: TModel[]): TModel[] {
        const keyOf = (record: TModel): unknown =>
            (record as Record<string, unknown>).id ?? JSON.stringify(record);
        const keys = new Set(rows.map(keyOf));

        return kept.filter(record => keys.has(keyOf(record)));
    }

    /**
     * Counts the number of records matching the given filter
     * 
     * @template T - The entity type
     * @param entityModel - The Prisma model (delegate) to query
     * @param getModelInformation - Function to get model information
     * @param filter - Filter criteria
     * @returns Promise<number> - The count of matching records
     */
    public static async countByFilter<TModel extends object>(
        entityModel: EntityPrismaModel<TModel>,
        getModelInformation: () => ModelInfo,
        filter: Partial<TModel>
    ): Promise<number> {
        if (!entityModel) throw new Error("The model is not defined in the BaseEntity class.");

        let modelInfo: ModelInfo | null = null;
        try {
            modelInfo = getModelInformation();
        } catch (error) {
            logError("countByFilter - getModelInformation", error as Error, {
                modelName: entityModel.name
            });
        }

        const whereClause = adaptNullConditions(
            SearchUtils.applyDefaultFilters(filter, modelInfo) as Record<string, unknown>,
            modelInfo
        );

        return entityModel.count({ where: whereClause });
    }

    /**
     * Deletes entities matching the given filter
     * 
     * @template T - The entity type
     * @param entityModel - The Prisma model (delegate) to query
     * @param getModelInformation - Function to get model information
     * @param filter - Filter criteria
     * @param options - Query options (search)
     * @returns Promise<number> - The number of deleted records
     * @throws Error if a filter or search value is `undefined` or cannot narrow the query
     */
    public static async deleteByFilter<TModel extends object>(
        entityModel: EntityPrismaModel<TModel>,
        getModelInformation: () => ModelInfo,
        filter: Partial<TModel>,
        options?: FindByFilterOptions.Options
    ): Promise<number> {
        if (!entityModel) throw new Error("The model is not defined in the BaseEntity class.");

        const whereClause = this.buildFilterWhere(entityModel, getModelInformation, filter, options, "deleteByFilter");

        try {
            const result = await entityModel.deleteMany({
                where: whereClause
            });
            return result.count || 0;
        } catch (error) {
            logError("deleteByFilter", error as Error, { modelName: entityModel.name });
            return 0;
        }
    }

    /**
     * Applies one set of changes to every record matching a filter and search
     *
     * @template TModel - The entity type
     * @param entityModel - The Prisma model (delegate) to query
     * @param getModelInformation - Function to get model information
     * @param filter - Base equality filter, ANDed with the search
     * @param data - The already-prepared update payload (scalar fields and foreign keys)
     * @param options - Query options; only `search` and `tx` are used here
     * @returns Promise<number> - The number of updated records
     *
     * @remarks
     * Maps to Prisma's `updateMany`, so `data` may only set scalar fields and foreign keys — not
     * nested relation writes. An empty payload updates nothing and returns 0 without a query.
     * A filter or search value that is `undefined` or cannot narrow the query makes the call throw.
     */
    public static async updateByFilter<TModel extends object>(
        entityModel: EntityPrismaModel<TModel>,
        getModelInformation: () => ModelInfo,
        filter: Partial<TModel>,
        data: Record<string, unknown>,
        options?: FindByFilterOptions.Options
    ): Promise<number> {
        if (!entityModel) throw new Error("The model is not defined in the BaseEntity class.");

        if (!data || Object.keys(data).length === 0) return 0;

        const whereClause = this.buildFilterWhere(entityModel, getModelInformation, filter, options, "updateByFilter");

        try {
            const result = await entityModel.updateMany({
                where: whereClause,
                data
            });
            return result.count || 0;
        } catch (error) {
            logError("updateByFilter", error as Error, { modelName: entityModel.name });
            return 0;
        }
    }

    /**
     * Builds the `where` clause shared by the filter-based mutations
     *
     * @param context - Caller name, for error logging
     * @returns The combined base filter and search tree
     * @private
     */
    private static buildFilterWhere<TModel extends object>(
        entityModel: EntityPrismaModel<TModel>,
        getModelInformation: () => ModelInfo,
        filter: Partial<TModel>,
        options: FindByFilterOptions.Options | undefined,
        context: string
    ): Record<string, unknown> {
        let modelInfo: ModelInfo | null = null;
        try {
            modelInfo = getModelInformation();
        } catch (error) {
            logError(`${context} - getModelInformation`, error as Error, {
                modelName: entityModel.name
            });
        }

        let whereClause = SearchUtils.applyStrictFilters(
            filter as Record<string, unknown>,
            modelInfo
        ) as Record<string, unknown>;
        if (options?.search !== undefined) {
            whereClause = SearchResolver.mergeStrict(whereClause, options.search, modelInfo);
        }

        return adaptNullConditions(whereClause, modelInfo);
    }

    private static sortResults<TModel extends object>(
        data: TModel[],
        orderBy?: FindByFilterOptions.OrderBy
    ): TModel[] {
        if (!orderBy) return data;

        // Normalize orderBy to always be an array of OrderByItem
        const orderByArray: FindByFilterOptions.OrderByItem[] = Array.isArray(orderBy) 
            ? orderBy 
            : [orderBy];

        return [...data].sort((a, b) => {
            for (const orderByItem of orderByArray) {
                const [orderByKey, orderByDirection] = Object.entries(orderByItem)[0] as [
                    string,
                    "asc" | "desc"
                ];

                const aVal = (a as Record<string, unknown>)[orderByKey] as unknown;
                const bVal = (b as Record<string, unknown>)[orderByKey] as unknown;

                if (aVal == null && bVal == null) continue;
                if (aVal == null) return orderByDirection === "asc" ? -1 : 1;
                if (bVal == null) return orderByDirection === "asc" ? 1 : -1;

                if (aVal < bVal) return orderByDirection === "asc" ? -1 : 1;
                if (aVal > bVal) return orderByDirection === "asc" ? 1 : -1;
            }
            return 0;
        });
    }
}
