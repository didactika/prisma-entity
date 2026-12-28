---
title: Errors
summary: What the library throws, what it only logs and what to do.
order: 4
---

The library throws plain `Error` objects. It has no error codes. Errors from the database are Prisma errors and pass through unchanged.

## Thrown by the library

| Message starts with | When | What to do |
|---|---|---|
| `Prisma instance not configured` | No `configurePrisma` | Call it first |
| `Prisma client instance is required` | `configurePrisma` got no client | Pass the client |
| `maxConcurrency must be a positive integer` | Bad option | Fix the value |
| `maxQueriesPerSecond must be a positive number` | Bad option | Fix the value |
| `upsertManyUseRawQuery must be a boolean` | Bad option | Fix the value |
| `Model is not defined in the BaseEntity class` | `static model` is missing | Set it |
| `Cannot create: no data provided` | Empty instance | Pass values |
| `Cannot update: Missing primary key (id)` | No `id` | Pass it |
| `Cannot delete: Missing primary key (id)` | No `id` | Pass it |
| `No unique constraints found for model` | Upsert with nothing to match | Add a unique field |
| `Raw upsert cannot process` | New rows lack required fields | Pass them |
| `Nested transactions are not supported` | `runTransaction` inside another | Use the outer one |
| `Unknown field` | `updateManyById` or a raw `upsertMany` got a key that is not a field of the model, on SQL databases | Remove the key |
| `Invalid filter value for` | `deleteByFilter` or `updateByFilter` got a filter value that cannot be applied | Pass a value or remove the key |
| `Invalid search condition` | The same, for a search condition | Fix or remove the condition |
| `matches every value` | An empty `like`, `startsWith` or `endsWith` in one of those writes | Pass a value, or remove the condition |
| `Failed to create links in` | Inside a transaction, a row of a join model was not created | Check that both records exist |

## Logged, not thrown

These go to `console.error` and the call returns.

| Method | Returns |
|---|---|
| `delete` | `0` |
| `deleteByFilter`, `updateByFilter`, when the database rejects the statement | `0` |
| `deleteByIds` | The number of what did succeed |
| `createMany`, `updateManyById`, outside a transaction | The number of what did succeed |
| Links of list relations in `createMany`, `upsertMany` and `update`, outside a transaction | The call succeeds without them |
| `upsertMany`, when some groups fail and others do not, outside a transaction | Counts of the groups that ran |

Inside a [transaction](page:guides/use-transactions), the failures of the last three rows are thrown.

A `findByFilter` or a `countByFilter` that fails throws.
