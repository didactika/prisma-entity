---
title: Search
summary: Nodes, operators, modifiers, letter case and JSON paths of a search tree.
order: 2
---

## Nodes

| Node | Matches when |
|---|---|
| `{ and: [...] }` | Every child matches |
| `{ or: [...] }` | At least one child matches |
| `{ not: node }` | The child does not match |
| `{ field, operator }` | The condition holds |

An array at the root is `and`. In a read, nodes that end up empty are removed.

## Operators

One for each condition. Only `gte` and `lte` can go together.

| Operator | Value | Matches |
|---|---|---|
| `equals` | Any | Equal value. `null` means `IS NULL` |
| `like` | Text | Contains the text |
| `startsWith`, `endsWith` | Text | Starts or ends with the text |
| `in`, `notIn` | List | Is, or is not, one of the values |
| `hasSome`, `hasEvery` | List | A list of scalars holds some or all of them |
| `gte`, `lte` | Number, date or text | Order comparison |
| `between` | `[min, max]` | Both ends included |
| `isNull` | `true` | `IS NULL` |

On a nullable field, order comparisons leave out `null` rows unless you set `orNull`.

MongoDB leaves an optional field out of a document when no value is given for it. By default, `null`, `isNull` and `orNull` match only a stored `null`. With the option [`mongodb: { nullMatchesMissing: true }`](page:reference/configuration#options) they also match such a field, in the filters and searches of `findByFilter`, `updateByFilter` and `deleteByFilter`, and in the filter of `countByFilter`. A write by filter can then reach more records. Inside an embedded document, the document has to be there. Prisma cannot ask whether a `Json` field is missing, so on one only a stored `null` matches. The option is planned to be the default in 4.0.

In a read, a value that is `''`, `undefined` or `[]` removes the condition.

`deleteByFilter` and `updateByFilter` remove nothing. `''`, `0` and `false` are values. An empty `like`, `startsWith` or `endsWith`, which every value matches, an `undefined` or empty value, a `null` outside `equals`, an empty group or a condition that cannot be applied throws.

## Modifiers

| Modifier | Default | Meaning |
|---|---|---|
| `relation` | `'some'` | For relations with many records: `some`, `every`, `none` |
| `orNull` | `false` | Also match `null` |
| `insensitive` | See below | Ignore letter case in this condition |

A relation with one record is followed as it is. `every` is true when there are no related records.

## Letter case

`like`, `startsWith` and `endsWith` ignore letter case unless you turn it off.

| Database | How |
|---|---|
| PostgreSQL, MongoDB | The library asks Prisma for `mode: 'insensitive'`. `insensitive: false` gives exact case |
| SQLite | The database ignores case for ASCII letters. `insensitive: false` has no effect |
| MySQL | The collation of the column decides. `insensitive: false` has no effect |

`equals` is exact unless you set `insensitive: true`, and only PostgreSQL and MongoDB apply it.

## JSON columns and embedded documents

A path that goes into a `Json` field filters inside the value. A numeric part is an array index.

```ts
import type { Search } from '@didactika/prisma-entity';

const inside: Search.Input = [
  { field: 'metadata.color', equals: 'red' },
  { field: 'metadata.dimensions.width', gte: 10 },
  { field: 'metadata.tags.0', equals: 'sale' },
  { field: 'metadata.tags', hasEvery: ['sale'] },
];
```

| Database | Operators in a JSON path |
|---|---|
| PostgreSQL | `equals`, `like`, `startsWith`, `endsWith`, `gte`, `lte`, `between`, `hasEvery` |
| MySQL | `equals` |
| SQLite | None: the query throws |

`in`, `notIn`, `hasSome` and `isNull` remove the condition in a JSON path. In `deleteByFilter` and `updateByFilter` they throw.

On MongoDB, a path into an embedded document works as a path into a relation.

## Long lists

In `findByFilter`, an `in` or `notIn` list with more than 10,000 values is split into several queries, and their results are combined. A negated list is split earlier on SQLite, over 900 values. On SQL Server every list is split over 2,000 values. `orderBy`, `pagination` and `onlyOne` then apply in memory, so sorting works on fields of the record only. Only the first such list is split.

Across a relation with many records, a list is not split when that would change its meaning: `notIn` with `some` or `none`, and `in` with `every`. The query then goes to the database as it is.

On SQLite, a `notIn` list of 1,000 values or more that is not split exceeds the parameters that a query accepts, as in `deleteByFilter` and `updateByFilter`.

On SQL Server, `countByFilter`, `deleteByFilter` and `updateByFilter` do not split lists. A search with about 2,100 values or more fails there: `deleteByFilter` and `updateByFilter` log the error and return 0.

Before 3.1.4, a long `notIn` returned wrong rows, and a split search ignored pagination.
