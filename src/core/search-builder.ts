import {FindByFilterOptions} from "./structures/types/search.types";
import ConditionUtils from "./condition-utils";
import ObjectUtils from "./object-utils";
import { getPrismaInstance } from "./config";
import { isApplicableValue } from "./utils/validation-utils";

/** Keys that mark an object as a Prisma operator, which a further path cannot be merged into */
const OPERATOR_KEYS = new Set([
    "equals", "not", "contains", "startsWith", "endsWith", "in", "notIn", "gte", "lte", "hasSome", "hasEvery"
]);

/**
 * SearchBuilder class for constructing complex search filters
 * Combines multiple search conditions into a single filter object
 * 
 * @class SearchBuilder
 */
export default class SearchBuilder {
    /**
     * Builds a complete search filter by applying string, range, and list searches
     * 
     * @param baseFilter - The base filter object to extend
     * @param options - Search options containing string, range, and list searches
     * @param modelInfo - Optional Prisma model information for relation detection
     * @returns Combined filter object with all search conditions applied
     * 
     * @example
     * ```typescript
     * const filter = SearchBuilder.build(
     *   { isActive: true },
     *   {
     *     stringSearch: [{ keys: ['name'], value: 'John', mode: 'LIKE' }],
     *     rangeSearch: [{ keys: ['age'], min: 18, max: 65 }]
     *   }
     * );
     * // Returns: { isActive: true, name: { contains: 'John' }, age: { gte: 18, lte: 65 } }
     * ```
     */
    public static build(
        baseFilter: Record<string, any>,
        options: FindByFilterOptions.SearchOptions,
        modelInfo?: any
    ): Record<string, any> {
        const filter = { ...baseFilter };

        if (options.stringSearch) this.apply(filter, options.stringSearch, ConditionUtils.string, modelInfo);
        if (options.rangeSearch) this.apply(filter, options.rangeSearch, ConditionUtils.range, modelInfo);
        if (options.listSearch) this.apply(filter, options.listSearch, ConditionUtils.list, modelInfo);

        return filter;
    }

    /**
     * Like {@link build}, for operations that write: no condition of the search or of the base
     * filter is ever pruned, overwritten or removed
     *
     * @remarks
     * Conditions on a path already taken are added under `AND`, and every `or` condition goes
     * into one `OR` that is itself required. A condition with `includeNull` outside an `or`
     * group narrows on its own.
     *
     * @param baseFilter - The base filter object to extend
     * @param options - Search options containing string, range, and list searches
     * @param modelInfo - Optional Prisma model information for relation detection
     * @throws Error if any part of the search would be left out of the query
     * @internal
     */
    public static buildStrict(
        baseFilter: Record<string, any>,
        options: FindByFilterOptions.SearchOptions,
        modelInfo?: any
    ): Record<string, any> {
        this.assertApplicable(options);

        const filter = { ...baseFilter };
        const required: Record<string, any>[] = [];
        const alternatives: Record<string, any>[] = [];

        const searches: Array<{ option: any; condition: any }> = [
            ...(options.stringSearch ?? []).map(option => ({ option, condition: ConditionUtils.string(option) })),
            ...(options.rangeSearch ?? []).map(option => ({ option, condition: ConditionUtils.range(option) })),
            ...(options.listSearch ?? []).map(option => ({ option, condition: ConditionUtils.list(option) }))
        ];

        for (const { option, condition } of searches) {
            const isRange = "gte" in condition || "lte" in condition;
            const includeNull = option.includeNull ?? false;

            for (const path of option.keys as string[]) {
                const value = this.buildConditionWithNullExclusion(path, condition, isRange, includeNull, modelInfo);
                const clause = () => ObjectUtils.buildWithRelations(path, value, modelInfo);
                const nullClause = () => ObjectUtils.buildWithRelations(path, { equals: null }, modelInfo);

                if (option.grouping === "or") {
                    alternatives.push(clause(), ...(includeNull ? [nullClause()] : []));
                } else if (includeNull) {
                    required.push({ OR: [clause(), nullClause()] });
                } else if (this.isPathFree(filter, path)) {
                    ObjectUtils.assign(filter, path, value, modelInfo);
                } else {
                    required.push(clause());
                }
            }
        }

        if (alternatives.length > 0) required.push({ OR: alternatives });
        if (required.length > 0) filter.AND = required;

        return filter;
    }

    /**
     * Rejects search options of which some part would not reach the query
     * @private
     */
    private static assertApplicable(options: FindByFilterOptions.SearchOptions): void {
        const reject = (detail: string): never => {
            throw new Error(`Invalid search ${detail}: it would be left out of the query.`);
        };

        if (!options || typeof options !== "object") reject("options");

        const lists = Object.entries(options).filter(([name]) => name !== "grouping");
        if (lists.length === 0) reject("options");

        for (const [name, list] of lists) {
            if (!["stringSearch", "rangeSearch", "listSearch"].includes(name)) reject(`option "${name}"`);
            if (!Array.isArray(list) || list.length === 0) reject(`option "${name}"`);

            for (const option of list as any[]) {
                const keys: unknown = option?.keys;
                if (!Array.isArray(keys) || keys.length === 0 || keys.some(key => typeof key !== "string" || !key.trim())) {
                    reject(`keys in "${name}"`);
                }

                const bounds = ["min", "max"].filter(bound => bound in option);
                const usable = name === "stringSearch"
                    ? isApplicableValue(option.value)
                    : name === "listSearch"
                        ? Array.isArray(option.values) && isApplicableValue(option.values)
                        : bounds.length > 0 && bounds.every(bound => isApplicableValue(option[bound]));

                if (!usable) reject(`value for "${option.keys.join(", ")}"`);

                if (name === "stringSearch" && option.value === "" && option.mode && option.mode !== "EXACT") {
                    throw new Error(
                        `Invalid search value for "${option.keys.join(", ")}": an empty "${option.mode}" matches every value.`
                    );
                }
            }
        }
    }

    /**
     * Whether a condition can be assigned at `path` without replacing or altering another one
     * @private
     */
    private static isPathFree(filter: Record<string, any>, path: string): boolean {
        const keys = path.split(".");
        let current = filter;

        for (let index = 0; index < keys.length; index++) {
            if (!(keys[index] in current)) return true;
            if (index === keys.length - 1) return false;

            const entry = current[keys[index]];
            current = entry.is ?? entry.some ?? entry;
            if (Object.keys(current).some(key => OPERATOR_KEYS.has(key))) return false;
        }

        return false;
    }

    /**
     * Applies a specific type of search condition to the filter
     * Handles both AND and OR grouping of conditions
     * Supports includeNull for range searches to include null values
     * 
     * @template T - Type of search condition with optional keys, grouping, and includeNull
     * @param filter - The filter object to modify
     * @param conditions - Array of search conditions to apply
     * @param buildCondition - Function to build the condition object from the search option
     * @param modelInfo - Optional Prisma model information for relation detection
     * @private
     * 
     * @remarks
     * - Skips invalid conditions using ConditionUtils.isValid()
     * - For includeNull: creates OR with condition and null check
     * - For OR grouping: adds conditions to filter.OR array and tracks paths for cleanup
     * - For AND grouping: assigns conditions directly to filter using ObjectUtils.assign()
     * - Cleans up duplicate paths that appear in OR conditions
     */
    private static apply<T extends { keys?: string[]; grouping?: "and" | "or"; includeNull?: boolean }>(
        filter: Record<string, any>,
        conditions: T[],
        buildCondition: (opt: T) => any,
        modelInfo?: any
    ): void {
        const orPaths = new Set<string>();

        for (const option of conditions) {
            const keys = option.keys ?? [];
            const grouping = option.grouping ?? "and";
            const condition = buildCondition(option);
            const includeNull = option.includeNull ?? false;

            if (!ConditionUtils.isValid(condition)) continue;

            const isRangeCondition = typeof condition === 'object' && condition !== null && (condition.gte !== undefined || condition.lte !== undefined);

            // If includeNull is true, create OR with condition and null
            if (includeNull && keys.length > 0) {
                filter.OR = filter.OR ?? [];
                
                for (const path of keys) {
                    // Add the original condition
                    filter.OR.push(ObjectUtils.buildWithRelations(path, condition, modelInfo));
                    // Add the null condition
                    filter.OR.push(ObjectUtils.buildWithRelations(path, { equals: null }, modelInfo));
                    orPaths.add(path);
                }
            } else if (grouping === "or") {
                filter.OR = filter.OR ?? [];

                for (const path of keys) {
                    const conditionWithNullExclusion = this.buildConditionWithNullExclusion(path, condition, isRangeCondition, includeNull, modelInfo);
                    filter.OR.push(ObjectUtils.buildWithRelations(path, conditionWithNullExclusion, modelInfo));
                    orPaths.add(path);
                }
            } else {
                for (const path of keys) {
                    const conditionWithNullExclusion = this.buildConditionWithNullExclusion(path, condition, isRangeCondition, includeNull, modelInfo);
                    ObjectUtils.assign(filter, path, conditionWithNullExclusion, modelInfo);
                }
            }
        }

        ObjectUtils.clean(filter, orPaths);
    }

    private static buildConditionWithNullExclusion(
        path: string,
        condition: any,
        isRangeCondition: boolean,
        includeNull: boolean,
        modelInfo?: any
    ): any {
        if (!isRangeCondition || includeNull) {
            return condition;
        }

        if (this.shouldExcludeNull(path, modelInfo)) {
            return { ...condition, not: null };
        }

        return condition;
    }

    private static shouldExcludeNull(path: string, modelInfo?: any): boolean {
        if (!modelInfo) {
            return true;
        }

        const fieldInfo = this.getFieldInfoForPath(path, modelInfo);
        if (!fieldInfo) {
            return false;
        }

        return fieldInfo.isRequired === false;
    }

    private static getFieldInfoForPath(path: string, modelInfo: any): any | null {
        const keys = path.split('.');
        let currentModelInfo = modelInfo;

        for (let index = 0; index < keys.length; index++) {
            const key = keys[index];
            const field = currentModelInfo?.fields?.find((f: any) => f.name === key);

            if (!field) {
                return null;
            }

            if (index === keys.length - 1) {
                return field;
            }

            if (field.kind !== 'object') {
                return null;
            }

            currentModelInfo = this.getRelatedModelInfo(field.type);
            if (!currentModelInfo) {
                return null;
            }
        }

        return null;
    }

    private static getRelatedModelInfo(modelName: string): any | null {
        try {
            const prisma = getPrismaInstance() as any;
            return prisma?._runtimeDataModel?.models?.[modelName] ?? null;
        } catch {
            return null;
        }
    }
}