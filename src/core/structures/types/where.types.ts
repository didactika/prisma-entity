/** A Prisma `where` clause, or any object nested in one */
export type WhereClause = Record<string, unknown>;

/** The part of Prisma's runtime model information needed to read a `where` clause */
export interface ModelFields {
    fields: ReadonlyArray<{
        name: string;
        kind: string;
        type: string;
        isList?: boolean;
        isRequired?: boolean;
    }>;
}
