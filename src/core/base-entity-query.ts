import { FindByFilterOptions } from "./structures/types/search.types";
import ModelUtils from "./model-utils";
import SearchUtils from "./search-utils";
import SearchBuilder from "./search-builder";
import ObjectUtils from "./object-utils";
import { getDatabaseProviderCached, type DatabaseProvider } from "./utils/database-utils";
import { isNonEmptyArray } from "./utils/validation-utils";
import { logError } from "./utils/error-utils";
import { executeWithOrBatching, deduplicateResults } from "./query-utils";
import { executeInParallel } from "./utils/parallel-utils";
import { getPrismaInstance, isParallelEnabled, isPrismaConfigured } from "./config";
import { EntityPrismaModel } from "./structures/interfaces/entity.interface";
import { shouldDisableParallel } from "./utils/transaction-utils";

type ModelInfo = ReturnType<typeof ModelUtils.getModelInformationCached>;

const CHUNK_SIZE = 10000;

/** Values a `NOT_IN` list may hold on providers that accept fewer parameters than a chunk */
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
 * - Automatic chunking for large list searches (>10k items)
 * - Parallel execution for improved performance
 * - Optimized OR batching for large condition sets
 * - Array filter support with filterGrouping (OR/AND)
 */
export default class BaseEntityQuery {
    /**
     * Finds entities by applying filters, search criteria, pagination, and ordering.
     * 
     * Supports relation includes, complex searches, and automatic chunking for large list searches (>10k items).
     * Automatically optimizes queries with large OR conditions using batching.
     * 
     * @param filter - Single filter object or array of filters (combined with options.filterGrouping)
     */
    public static async findByFilter<TModel extends object>(
        entityModel: EntityPrismaModel<TModel>,
        getModelInformation: () => ModelInfo,
        filter: FindByFilterOptions.FilterInput<TModel>,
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

        // Handle array of filters with filterGrouping
        let whereClauseBase: Record<string, unknown>;
        
        if (Array.isArray(filter)) {
            const filterGrouping = options.filterGrouping ?? 'and';
            const processedFilters = filter.map(f => 
                SearchUtils.applyDefaultFilters(f as Record<string, unknown>, modelInfo)
            );
            
            // Wrap in AND to prevent OR batching optimization from interfering
            // This ensures user-provided array filters work with complex conditions
            if (filterGrouping === 'or') {
                whereClauseBase = { AND: [{ OR: processedFilters }] };
            } else {
                whereClauseBase = { AND: processedFilters };
            }
        } else {
            whereClauseBase = SearchUtils.applyDefaultFilters(
                filter as Record<string, unknown>,
                modelInfo
            ) as Record<string, unknown>;
        }

        const chunkPlan = BaseEntityQuery.planChunks(options.search, modelInfo);

        if (chunkPlan === null) {
            let whereClause: Record<string, unknown> = whereClauseBase;
            if (options.search) {
                whereClause = SearchUtils.applySearchFilter(
                    whereClause,
                    options.search,
                    modelInfo
                ) as Record<string, unknown>;
            }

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
                chunkSearch =>
                    SearchUtils.applySearchFilter(
                        whereClauseBase,
                        chunkSearch,
                        modelInfo
                    ) as Record<string, unknown>
            );

            const useParallel =
                options.parallel !== false &&
                isParallelEnabled() &&
                chunkWhereClauses.length > 1 &&
                !shouldDisableParallel();

            let combined: TModel[];

            if (chunkPlan.intersects) {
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
     * Splits the first list search holding more than {@link CHUNK_SIZE} values into one search
     * per chunk
     *
     * @returns The searches and whether their results intersect (`NOT_IN`, `HAS_EVERY`) or add up,
     * or null when no list is oversized
     * @throws Error if the results of the chunks cannot be recombined exactly
     */
    private static planChunks(
        search: FindByFilterOptions.SearchOptions | undefined,
        modelInfo: ModelInfo | null
    ): { searches: FindByFilterOptions.SearchOptions[]; intersects: boolean } | null {
        const lists = search?.listSearch ?? [];
        const provider = isPrismaConfigured() ? getDatabaseProviderCached(getPrismaInstance()) : null;
        const negatedSize = (provider && NEGATED_CHUNK_SIZES[provider]) || CHUNK_SIZE;
        const sizeOf = (mode: string | undefined): number => (mode === "NOT_IN" ? negatedSize : CHUNK_SIZE);
        const index = lists.findIndex(list => Array.isArray(list.values) && list.values.length > sizeOf(list.mode));
        if (index === -1) return null;

        const list = lists[index];
        const intersects = list.mode === "NOT_IN" || list.mode === "HAS_EVERY";
        const keys = list.keys ?? [];

        if (intersects) {
            const crossesList = keys.some(path => {
                let node: any = ObjectUtils.buildWithRelations(path, true, modelInfo);
                while (typeof node === "object") {
                    if ("some" in node) return true;
                    node = Object.values(node)[0];
                }
                return false;
            });

            if (crossesList || (list.grouping === "or" && keys.length > 1)) {
                if (list.values.length <= CHUNK_SIZE) return null;
                throw new Error(
                    `listSearch ${list.mode} takes at most ${CHUNK_SIZE} values on a to-many relation ` +
                    `or on several keys grouped with "or".`
                );
            }
        }

        const size = sizeOf(list.mode);

        const searches: FindByFilterOptions.SearchOptions[] = [];
        for (let start = 0; start < list.values.length; start += size) {
            const chunk = { ...list, values: list.values.slice(start, start + size) };
            searches.push({ ...search, listSearch: lists.map((item, i) => (i === index ? chunk : item)) });
        }

        return { searches, intersects };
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

        const whereClause = SearchUtils.applyDefaultFilters(
            filter,
            modelInfo
        ) as Record<string, unknown>;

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

        let modelInfo: ModelInfo | null = null;
        try {
            modelInfo = getModelInformation();
        } catch (error) {
            logError("deleteByFilter - getModelInformation", error as Error, {
                modelName: entityModel.name
            });
        }

        let whereClause = SearchUtils.applyStrictFilters(
            filter as Record<string, unknown>,
            modelInfo
        ) as Record<string, unknown>;
        if (options?.search !== undefined) {
            whereClause = SearchBuilder.buildStrict(whereClause, options.search, modelInfo);
        }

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
