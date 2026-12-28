---
title: Troubleshooting
summary: Symptoms, their cause and what to do.
order: 9
---

## `Prisma instance not configured`

Cause: an operation ran before `configurePrisma`.

Solution: call it in the module that creates the client, and import that module from your entities.

## A value passed to the constructor is `undefined`

Cause: the property is a class field without `declare`.

The first `create`, `update`, `toObject` or `toJson` of such a class writes a warning with the names of the properties.

Solution: declare them as in [Define an entity](page:guides/define-an-entity#why-declare-matters).

## A read returns everything, or a write changes too much

Cause: reads remove empty values from filters and searches. A write acts on every row with an empty filter and no search.

Solution: check the values before the call. See [Security](page:concepts/security#filters-that-match-everything).

## `Invalid filter value for` or `Invalid search condition`

Cause: `deleteByFilter` or `updateByFilter` got a value that would be left out of the query, such as `undefined` or an empty list, or an empty `like`, `startsWith` or `endsWith`, which every value matches.

Solution: pass a value, or remove the condition from the call.

## `Unknown field`

Cause: an object passed to `updateManyById` or `upsertMany` has a key that is not a field of the model.

Solution: build the object from the fields of the model.

## `createMany` returns less than expected

Cause: repeated items were removed, records collided with stored ones, or a group failed. Read the log.

Solution: see [Create many](page:guides/save-in-batches#create-many).

## `update` does not change a list relation

Cause: `update` ignores lists of related records unless you ask for them.

Solution: pass `handleRelations: true`. See [Save relations](page:guides/save-relations#add-links-to-an-existing-record).

## A date filter misses rows on SQLite

Cause: a version before 3.1.4 stored the date in a format that Prisma filters do not match.

Solution: update the library and write the affected dates again.

## `Could not detect database provider, defaulting to sqlite`

Cause: the client does not say which database it uses, and `DATABASE_URL` is not set or does not start with a known protocol.

Solution: set `DATABASE_URL` to the connection string of the database that the client uses. Otherwise raw SQL is written for SQLite. Before 3.1.4, the library did not read the database from the client.

## `No unique constraints found for model`

Cause: `upsert` or `upsertMany` on a model with no unique field, constraint or `id`.

Solution: add one to the schema.

## `Raw upsert cannot process ... missing required fields`

Cause: a new row lacks a required field.

Solution: pass the field, or give it a default in the schema.

## On SQLite, a long `notIn` fails

Cause: a list of 1,000 values or more exceeds the parameters that SQLite accepts in a query. `findByFilter` splits it, but not in a write, across a relation with many records, or when it is the second long list of a search.

Solution: keep such a list under 1,000 values.
