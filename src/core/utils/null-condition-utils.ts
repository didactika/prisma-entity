import { getPrismaInstance, isNullMatchingMissing, isPrismaConfigured } from "../config";
import type { ModelFields, WhereClause } from "../structures/types/where.types";
import { getDatabaseProviderCached } from "./database-utils";

const LOGICAL_KEYS = new Set(["AND", "OR", "NOT"]);
const RELATION_KEYS = ["is", "some", "every", "none"];

/**
 * Adapts the `null` conditions of a `where` clause to MongoDB documents.
 *
 * @remarks
 * A `null` condition on an embedded document is written without the `is` wrapper of a relation,
 * which Prisma rejects there.
 *
 * With `mongodb.nullMatchesMissing`, those conditions match missing fields too. Prisma leaves an
 * optional field out of a MongoDB document when no value is given for it, reads it back as `null`,
 * and does not match it with `{ equals: null }`. Every such condition on an optional
 * scalar, enum or embedded document field is then widened to also accept `isSet: false`. Inside an
 * optional embedded document, the document itself still has to be there.
 *
 * `Json` fields have no `isSet` filter in Prisma and are left as they are. Other providers get the
 * clause back unchanged.
 *
 * @param where - Prisma `where` clause built from a filter and a search tree
 * @param model - Model information for the root of the clause
 * @returns The clause to send to Prisma
 * @internal
 */
export function adaptNullConditions(where: WhereClause, model: ModelFields | null): WhereClause {
    if (!model || !isPrismaConfigured() || getDatabaseProviderCached(getPrismaInstance()) !== "mongodb") {
        return where;
    }

    return rewriteClause(where, model, isNullMatchingMissing());
}

function rewriteClause(where: WhereClause, model: ModelFields, matchMissing: boolean): WhereClause {
    const result: WhereClause = {};
    const widened: WhereClause[] = [];
    let changed = false;

    for (const [key, value] of Object.entries(where)) {
        if (LOGICAL_KEYS.has(key)) {
            const next = Array.isArray(value)
                ? value.map(child => rewriteClause(child as WhereClause, model, matchMissing))
                : rewriteClause(value as WhereClause, model, matchMissing);
            changed = changed || (Array.isArray(next)
                ? next.some((child, index) => child !== (value as unknown[])[index])
                : next !== value);
            result[key] = next;
            continue;
        }

        const field = model.fields.find(candidate => candidate.name === key);
        const runtime = (getPrismaInstance() as any)._runtimeDataModel;
        const embedded: ModelFields | undefined = field?.kind === "object" ? runtime?.types?.[field.type] : undefined;
        const isOptionalValue = matchMissing
            && field !== undefined
            && field.isRequired === false
            && !field.isList
            && field.type !== "Json"
            && (field.kind !== "object" || embedded !== undefined);

        const condition = embedded && isNullCondition((value as WhereClause)?.is) ? (value as WhereClause).is : value;

        if (isOptionalValue && isNullCondition(condition)) {
            widened.push({ OR: [{ [key]: condition }, { [key]: { isSet: false } }] });
            changed = true;
            continue;
        }

        if (condition !== value) {
            result[key] = condition;
            changed = true;
            continue;
        }

        const related: ModelFields | undefined = embedded
            ?? (field?.kind === "object" ? runtime?.models?.[field.type] : undefined);
        const relationKey = related ? RELATION_KEYS.find(candidate => isClause((value as WhereClause)?.[candidate])) : undefined;

        if (!related || !relationKey) {
            result[key] = value;
            continue;
        }

        const inner = (value as WhereClause)[relationKey] as WhereClause;
        const next = rewriteClause(inner, related, matchMissing);
        if (next === inner) {
            result[key] = value;
            continue;
        }

        changed = true;
        const rewritten = { [key]: { ...(value as WhereClause), [relationKey]: next } };
        if (matchMissing && relationKey === "is" && embedded && field?.isRequired === false) {
            widened.push({ [key]: { isNot: null } }, rewritten);
        } else {
            Object.assign(result, rewritten);
        }
    }

    if (!changed) return where;
    if (widened.length === 0) return result;

    const existing = result.AND === undefined ? [] : ([] as unknown[]).concat(result.AND);
    return { ...result, AND: [...existing, ...widened] };
}

function isClause(value: unknown): boolean {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullCondition(value: unknown): boolean {
    return isClause(value)
        && Object.keys(value as WhereClause).length === 1
        && (value as WhereClause).equals === null;
}
