import { PrismaClient } from "@prisma/client";
import DataUtils from "./data-utils";
import ModelUtils from "./model-utils";
import { getPrismaInstance, isPrismaConfigured } from './config';
import { quoteIdentifier, formatBoolean, getDatabaseProviderCached, type DatabaseProvider } from "./utils/database-utils";
import { isObject, shouldSkipField as validationShouldSkipField } from "./utils/validation-utils";

/**
 * BaseEntityHelpers - Internal helper methods for BaseEntity operations.
 * 
 * Provides utility methods for data sanitization, validation, and SQL query building.
 * Extracted from BaseEntity to improve code organization and maintainability.
 * 
 * Features:
 * - Key sanitization (removing leading underscores)
 * - Deduplication based on unique constraints
 * - Update payload pruning
 * - Optimized SQL query building with CASE WHEN
 * - Database-specific value escaping
 * - JSON field handling
 * 
 * @example
 * ```typescript
 * // Sanitize keys before database operation
 * const clean = BaseEntityHelpers.sanitizeKeysRecursive(userData);
 * 
 * // Build optimized batch update query
 * const { query } = BaseEntityHelpers.buildUpdateQuery(
 *   updates,
 *   'users',
 *   modelInfo
 * );
 * ```
 */
export default class BaseEntityHelpers {
    /**
     * Recursively sanitizes object keys by removing leading underscores.
     * 
     * Used to clean up internal property names before database operations.
     * Handles nested objects and arrays recursively.
     * 
     * @param obj - Object, array, or primitive value to sanitize
     * @returns Sanitized copy of the input
     * 
     * @example
     * ```typescript
     * const data = {
     *   _name: 'Alice',
     *   __email: 'alice@example.com',
     *   profile: { _bio: 'Developer' }
     * };
     * 
     * const clean = BaseEntityHelpers.sanitizeKeysRecursive(data);
     * // Result: { name: 'Alice', email: 'alice@example.com', profile: { bio: 'Developer' } }
     * ```
     */
    public static sanitizeKeysRecursive(obj: any): any {
        if (Array.isArray(obj)) {
            return obj.map((item) => this.sanitizeKeysRecursive(item));
        } else if (obj instanceof Date) {
            // Preserve Date objects as-is (they pass isObject check but shouldn't be iterated)
            return obj;
        } else if (isObject(obj)) {
            // Use validation-utils.isObject
            return Object.keys(obj).reduce((acc, key) => {
                const sanitizedKey = key.replace(/^_+/, "");
                acc[sanitizedKey] = this.sanitizeKeysRecursive(obj[key]);
                return acc;
            }, {} as any);
        }
        return obj;
    }

    /**
     * Deduplicates data based on unique constraints defined in the model.
     * 
     * Keeps the first occurrence of each unique record based on model's unique constraints.
     * Useful for preventing duplicate key errors in batch operations.
     * 
     * @param data - Array of data to deduplicate
     * @param modelName - Name of the Prisma model
     * @returns Deduplicated array
     * 
     * @example
     * ```typescript
     * const users = [
     *   { email: 'alice@example.com', name: 'Alice' },
     *   { email: 'bob@example.com', name: 'Bob' },
     *   { email: 'alice@example.com', name: 'Alice Duplicate' } // Will be removed
     * ];
     * 
     * const deduplicated = BaseEntityHelpers.deduplicateByUniqueConstraints(users, 'User');
     * // Result: First two users only (assuming email is unique)
     * ```
     */
    public static deduplicateByUniqueConstraints<T extends Record<string, any>>(
        data: T[],
        modelName: string
    ): T[] {
        const constraints = ModelUtils.getUniqueConstraints(modelName);

        if (!constraints || constraints.length === 0) {
            return data;
        }

        const seen = new Set<string>();
        // Pre-allocate array with estimated size for better performance
        const deduplicated: T[] = [];

        for (const item of data) {
            let isDuplicate = false;
            // Cache constraint keys to avoid repeated string operations
            const constraintKeys: string[] = [];

            for (const constraintFields of constraints) {
                // Check if item has values for all constraint fields
                let hasAllFields = true;
                for (const field of constraintFields) {
                    const val = item[field];
                    if (val === undefined || val === null) {
                        hasAllFields = false;
                        break;
                    }
                }
                // Skip this constraint if item doesn't provide all field values
                if (!hasAllFields) continue;

                // Build key using array join (more efficient than repeated concatenation)
                const keyParts: string[] = new Array(constraintFields.length);
                for (let i = 0; i < constraintFields.length; i++) {
                    keyParts[i] = `${constraintFields[i]}:${item[constraintFields[i]]}`;
                }
                const key = keyParts.join('|');

                if (seen.has(key)) {
                    isDuplicate = true;
                    break;
                }
                constraintKeys.push(key);
            }

            if (!isDuplicate) {
                // Add all constraint keys to seen set
                for (const key of constraintKeys) {
                    seen.add(key);
                }
                deduplicated.push(item);
            }
        }

        return deduplicated;
    }

    /**
     * Prunes update payload by removing fields that should not be updated.
     * 
     * Removes fields like 'id', 'createdAt', and relation objects if their FK field exists.
     * Ensures only valid update fields are included in the payload.
     * 
     * @param obj - Object to prune
     * @returns Pruned object with only updateable fields
     * 
     * @example
     * ```typescript
     * const updateData = {
     *   id: 1,
     *   name: 'Alice',
     *   createdAt: new Date(),
     *   userId: 5,
     *   user: { id: 5, name: 'User' } // Will be removed (FK exists)
     * };
     * 
     * const pruned = BaseEntityHelpers.pruneUpdatePayload(updateData);
     * // Result: { name: 'Alice', userId: 5 }
     * ```
     */
    public static pruneUpdatePayload(obj: Record<string, any>): Record<string, any> {
        const out: Record<string, any> = {};

        for (const [k, v] of Object.entries(obj)) {
            if (this.shouldSkipField(k, v)) continue;
            out[k] = v;
        }

        // Remove relation objects if their FK field exists
        this.removeRelationObjectsWithFK(out);

        return out;
    }

    /**
     * Determines if a field should be skipped during update operations.
     * 
     * Skips fields like 'id', 'createdAt', undefined values, and relation objects.
     * 
     * @param key - Field name
     * @param value - Field value
     * @returns true if field should be skipped, false otherwise
     * 
     * @example
     * ```typescript
     * BaseEntityHelpers.shouldSkipField('id', 1); // true
     * BaseEntityHelpers.shouldSkipField('createdAt', new Date()); // true
     * BaseEntityHelpers.shouldSkipField('name', 'Alice'); // false
     * ```
     */
    public static shouldSkipField(key: string, value: any): boolean {
        // Use validation-utils.shouldSkipField
        return validationShouldSkipField(key, value);
    }

    /**
     * Removes relation objects from payload if their foreign key field exists.
     * 
     * For example, if 'userId' exists, removes 'user' object to avoid conflicts.
     * Modifies the object in place.
     * 
     * @param obj - Object to modify (modified in place)
     * 
     * @example
     * ```typescript
     * const data = {
     *   name: 'Post',
     *   authorId: 5,
     *   author: { id: 5, name: 'Alice' }
     * };
     * 
     * BaseEntityHelpers.removeRelationObjectsWithFK(data);
     * // Result: { name: 'Post', authorId: 5 } (author object removed)
     * ```
     */
    public static removeRelationObjectsWithFK(obj: Record<string, any>): void {
        for (const key of Object.keys(obj)) {
            if (key.endsWith('Id')) {
                const rel = key.slice(0, -2);
                if (rel in obj) {
                    delete obj[rel];
                }
            }
        }
    }

    /**
     * Prepares a list of data for batch update operations.
     * 
     * Sanitizes keys, processes relations, and filters out non-scalar fields.
     * Preserves JSON fields while removing relation objects.
     * 
     * @param dataList - Array of data to prepare
     * @param modelInfo - Model information from Prisma
     * @returns Prepared array ready for batch update
     * 
     * @example
     * ```typescript
     * const updates = [
     *   { id: 1, name: 'Alice', profile: { id: 1 } },
     *   { id: 2, name: 'Bob', metadata: { key: 'value' } }
     * ];
     * 
     * const prepared = BaseEntityHelpers.prepareUpdateList(updates, modelInfo);
     * // Result: [
     * //   { id: 1, name: 'Alice', profileId: 1 },
     * //   { id: 2, name: 'Bob', metadata: { key: 'value' } }
     * // ]
     * ```
     */
    public static prepareUpdateList(dataList: Array<Partial<any>>, modelInfo?: any): Array<Record<string, any>> {
        // Build a set of JSON field names for quick lookup
        const jsonFields = new Set<string>();
        if (modelInfo?.fields) {
            for (const field of modelInfo.fields) {
                if (field.kind === 'scalar' && (field.type === 'Json' || field.type === 'Bytes')) {
                    jsonFields.add(field.name);
                }
            }
        }

        return this.sanitizeKeysRecursive(dataList)
            .filter((item: any) => item.id !== undefined && item.id !== null)
            .map((item: any) => {
                const processed = DataUtils.processRelations(item, modelInfo);
                return Object.fromEntries(
                    Object.entries(processed).filter(([key, val]) => {
                        if (key === 'id') return true;
                        if (val === undefined) return false;
                        if (val === null || val instanceof Date) return true;
                        if (Array.isArray(val)) return true;
                        // Allow JSON fields (plain objects)
                        if (jsonFields.has(key) && typeof val === 'object') return true;
                        // Filter out other objects (relations)
                        return typeof val !== 'object';
                    })
                );
            });
    }

    /**
     * Rejects items carrying a key that is not a field of the model.
     *
     * @remarks
     * Keys naming a relation are accepted, and left out of the SQL by the callers. Keys whose
     * value is `undefined` are ignored. Without field information nothing is checked.
     *
     * @param items - Items about to be turned into columns
     * @param modelInfo - Model information from Prisma
     * @throws Error naming the model and the unknown field
     * @internal
     */
    public static assertKnownFields(items: ReadonlyArray<Record<string, unknown>>, modelInfo?: any): void {
        if (!modelInfo?.fields?.length) return;

        const known = new Set<string>(modelInfo.fields.map((field: any) => field.name));
        known.add('id');

        for (const item of items) {
            for (const [key, value] of Object.entries(item)) {
                if (value !== undefined && !known.has(key)) {
                    throw new Error(`Unknown field "${key}" in model "${modelInfo.name}".`);
                }
            }
        }
    }

    /**
     * Returns the names of the relation fields of a model, which never map to a column.
     *
     * @param modelInfo - Model information from Prisma
     * @internal
     */
    public static getRelationFieldNames(modelInfo?: any): Set<string> {
        return new Set<string>(
            (modelInfo?.fields ?? [])
                .filter((field: any) => field.kind === 'object')
                .map((field: any) => field.name)
        );
    }

    /**
     * Builds an optimized SQL UPDATE query for batch updates.
     * 
     * Uses CASE WHEN statements for efficient multi-row updates in a single query.
     * Handles database-specific quoting and JSON field casting.
     * 
     * @param batch - Array of records to update (must include id field)
     * @param tableName - Name of the database table
     * @param modelInfo - Model information from Prisma
     * @returns Object with query string and set of IDs in batch
     * @throws Error if an item carries a key that is not a field of the model
     * 
     * @example
     * ```typescript
     * const updates = [
     *   { id: 1, name: 'Alice', status: 'active' },
     *   { id: 2, name: 'Bob', status: 'inactive' }
     * ];
     * 
     * const { query, idsInBatch } = BaseEntityHelpers.buildUpdateQuery(
     *   updates,
     *   'users',
     *   modelInfo
     * );
     * 
     * // Generated SQL:
     * // UPDATE "users"
     * // SET "name" = CASE "id"
     * //     WHEN 1 THEN 'Alice'
     * //     WHEN 2 THEN 'Bob'
     * //     ELSE "name"
     * // END,
     * // "status" = CASE "id"
     * //     WHEN 1 THEN 'active'
     * //     WHEN 2 THEN 'inactive'
     * //     ELSE "status"
     * // END
     * // WHERE "id" IN (1, 2);
     * ```
     */
    public static buildUpdateQuery(
        batch: Array<Record<string, any>>,
        tableName: string,
        modelInfo?: any
    ): {
        query: string | null;
        idsInBatch: Set<number>;
    } {
        this.assertKnownFields(batch, modelInfo);

        const prisma = getPrismaInstance();
        const relationFields = this.getRelationFieldNames(modelInfo);
        const updates = new Map<string, Map<number | string, unknown>>();
        const ids = new Set<number>();

        const fieldMap = new Map<string, string>();
        const jsonFields = new Set<string>();
        if (modelInfo?.fields) {
            modelInfo.fields.forEach((field: any) => {
                const fieldName = field.name;
                fieldMap.set(fieldName, field.dbName || fieldName);
                // Track JSON fields
                if (field.kind === 'scalar' && (field.type === 'Json' || field.type === 'Bytes')) {
                    jsonFields.add(fieldName);
                }
            });
        }

        for (const item of batch) {
            const itemId = item.id;
            if (itemId === undefined || itemId === null || itemId === '' || Number.isNaN(itemId)) continue;

            ids.add(itemId);

            for (const [key, value] of Object.entries(item)) {
                if (key === 'id' || value === undefined || relationFields.has(key)) continue;

                let fieldUpdates = updates.get(key);
                if (!fieldUpdates) {
                    fieldUpdates = new Map();
                    updates.set(key, fieldUpdates);
                }
                fieldUpdates.set(itemId, value);
            }
        }

        if (updates.size === 0 || ids.size === 0) {
            return { query: null, idsInBatch: ids };
        }

        const provider = getDatabaseProviderCached(prisma);

        // Pre-allocate array for better performance
        const setClauses: string[] = new Array(updates.size);
        let clauseIndex = 0;

        // Cache quoted identifiers to avoid repeated calls
        const quotedId = quoteIdentifier('id', prisma);

        for (const [field, fieldUpdates] of updates) {
            const isJsonField = jsonFields.has(field);

            // Use array and join instead of repeated string concatenation
            const whenClauses: string[] = [];
            for (const [id, value] of fieldUpdates) {
                let escapedValue = this.escapeValue(value, prisma, isJsonField);
                // For PostgreSQL JSON fields, cast the value to JSONB
                if (isJsonField && provider === 'postgresql') {
                    escapedValue = `${escapedValue}::jsonb`;
                }
                whenClauses.push(`        WHEN ${this.escapeValue(id, prisma)} THEN ${escapedValue}`);
            }

            // Use the mapped database column name
            const dbColumnName = fieldMap.get(field) || field;
            const quotedColumn = quoteIdentifier(dbColumnName, prisma);
            setClauses[clauseIndex++] = `    ${quotedColumn} = CASE ${quotedId}\n${whenClauses.join('\n')}\n        ELSE ${quotedColumn}\n    END`;
        }

        const idList = Array.from(ids, id => this.escapeValue(id, prisma)).join(', ');
        const quotedTableName = quoteIdentifier(tableName, prisma);

        const query = `UPDATE ${quotedTableName}
                       SET ${setClauses.join(',\n')}
                       WHERE ${quotedId} IN (${idList});`;

        return { query, idsInBatch: ids };
    }

    /**
     * Escapes a value for use in raw SQL queries.
     * 
     * Handles strings, numbers, booleans, dates, arrays, and JSON objects.
     * Uses database-specific escaping rules to prevent SQL injection.
     * 
     * @param value - Value to escape
     * @param prisma - Prisma client instance (for database-specific escaping)
     * @param isJsonField - Whether this is a JSON field (requires special handling)
     * @returns Escaped SQL string
     * 
     * @example
     * ```typescript
     * BaseEntityHelpers.escapeValue("O'Brien"); // "'O''Brien'"
     * BaseEntityHelpers.escapeValue(42); // "42"
     * BaseEntityHelpers.escapeValue(true, prisma); // "1" or "TRUE" (database-specific)
     * BaseEntityHelpers.escapeValue({ key: 'value' }, prisma, true); // '{"key":"value"}'
     * ```
     */
    public static escapeValue(value: any, prisma?: PrismaClient, isJsonField: boolean = false): string {
        if (value === null || value === undefined) return 'NULL';

        // For JSON fields, primitive values (number, boolean, string, Date) must be
        // serialized as JSON string literals so that PostgreSQL casts like ::jsonb work.
        // Without this, a numeric value 42 would produce `42::jsonb` which fails with
        // "cannot cast type integer to jsonb". The correct output is `'42'::jsonb`.
        if (isJsonField && (typeof value !== 'object' || value instanceof Date)) {
            return this.escapeJsonValue(value, prisma);
        }

        if (typeof value === 'string') {
            return this.quoteString(value, this.getEscapeProvider(prisma));
        }

        if (typeof value === 'boolean') {
            return formatBoolean(value, prisma);
        }

        if (typeof value === 'number') {
            return Number.isFinite(value) ? String(value) : 'NULL';
        }

        if (value instanceof Date) {
            return this.quoteDate(value, this.getEscapeProvider(prisma));
        }

        if (Array.isArray(value)) {
            // If it's a JSON field with an array, treat as JSON
            if (isJsonField) {
                return this.escapeJsonValue(value, prisma);
            }

            // Otherwise, treat as scalar array (PostgreSQL, etc.)
            const provider = this.getEscapeProvider(prisma);

            if (provider === 'postgresql') {
                // PostgreSQL native arrays use ARRAY constructor or array literal syntax
                // For string arrays: ARRAY['value1', 'value2']
                if (value.length === 0) return "ARRAY[]::text[]";

                return `ARRAY[${value.map((v) => this.escapeValue(v, prisma)).join(', ')}]`;
            }

            // For other databases (MySQL stores arrays as JSON)
            const joined = value.map((v) => this.toArrayElementText(v)).join(',');
            return this.quoteString(joined, provider);
        }

        // Handle JSON objects
        if (typeof value === 'object') {
            return this.escapeJsonValue(value, prisma);
        }

        return this.quoteString(String(value), this.getEscapeProvider(prisma));
    }

    /**
     * Provider whose literal syntax applies: the one of the configured client, or SQLite
     * when there is no client to ask.
     */
    private static getEscapeProvider(prisma?: PrismaClient): DatabaseProvider {
        if (prisma) return getDatabaseProviderCached(prisma);
        return isPrismaConfigured() ? getDatabaseProviderCached() : 'sqlite';
    }

    /**
     * Wraps text in a SQL string literal. Only MySQL treats the backslash as an escape character,
     * and SQL Server needs the `N` prefix to keep characters outside the database code page.
     */
    private static quoteString(value: string, provider: DatabaseProvider): string {
        const quoted = value.replace(/'/g, "''");
        if (provider === 'sqlserver') return `N'${quoted}'`;
        return `'${provider === 'mysql' ? quoted.replace(/\\/g, '\\\\') : quoted}'`;
    }

    /**
     * Writes a date as Prisma stores it, in UTC. PostgreSQL gets the zone too: a `timestamptz`
     * column would otherwise read the value in the zone of the session, and `timestamp` ignores it.
     */
    private static quoteDate(value: Date, provider: DatabaseProvider): string {
        if (provider === 'sqlite') return String(value.getTime());

        const iso = value.toISOString();
        return provider === 'postgresql' ? `'${iso}'` : `'${iso.slice(0, 23).replace('T', ' ')}'`;
    }

    /**
     * Text of one element of an array stored as a comma separated string.
     */
    private static toArrayElementText(value: unknown): string {
        if (typeof value === 'string') return value;
        if (value instanceof Date) return value.toISOString();
        if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
            return String(value);
        }
        return JSON.stringify(value) ?? '';
    }

    /**
     * Escapes a JSON value for SQL insertion.
     * 
     * Uses database-specific JSON handling to avoid escaping issues.
     * Handles backslash escaping differently for MySQL vs PostgreSQL.
     * 
     * MySQL JSON escaping rules:
     * - JSON.stringify() produces: {"path":"C:\\test"} (backslash already escaped in JSON)
     * - For SQL string literal, we need: '{"path":"C:\\\\test"}' (escape backslashes for SQL)
     * - MySQL JSON parser then reads: {"path":"C:\\test"} (correct!)
     * 
     * PostgreSQL JSONB escaping rules:
     * - JSON.stringify() produces: {"path":"C:\\test"} (backslash already escaped in JSON)
     * - PostgreSQL JSONB handles JSON natively, only need to escape single quotes for SQL string literal
     * - Result: '{"path":"C:\\test"}' -> PostgreSQL JSONB stores: C:\test (correct!)
     * 
     * @param value - JSON value to escape
     * @param prisma - Prisma client instance
     * @returns Escaped JSON string for SQL
     * 
     * @example
     * ```typescript
     * const data = { path: 'C:\\test', name: "O'Brien" };
     * 
     * // MySQL
     * const escaped = BaseEntityHelpers.escapeJsonValue(data, mysqlPrisma);
     * // Result: '{"path":"C:\\\\test","name":"O''Brien"}'
     * 
     * // PostgreSQL
     * const escaped = BaseEntityHelpers.escapeJsonValue(data, pgPrisma);
     * // Result: '{"path":"C:\\test","name":"O''Brien"}'
     * ```
     */
    public static escapeJsonValue(value: any, prisma?: PrismaClient): string {
        return this.quoteString(JSON.stringify(value), this.getEscapeProvider(prisma));
    }
}
