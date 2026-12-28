---
title: How it works
summary: What an entity class is, where its values live, how a call reaches Prisma and which operations run their own SQL.
order: 4
---

## An entity is a class over a model

A class that extends `BaseEntity` names a Prisma model delegate in `static model`. Static methods act on the model. Instance methods (`create`, `update`, `delete`) act on the values of one object.

Before a call reaches Prisma, the library prepares the values:

- A key that starts with `_` loses the underscore. `@Property` keeps the value of `name` in `_name`.
- A related object with an `id` becomes a link to that record.
- A related object without an `id` becomes a nested create.
- `Json`, `Bytes`, lists of scalars and MongoDB embedded documents are passed as they are.

## Results are records

Read methods return the records that Prisma returns. `create` and `update` also copy the returned record into the instance, so `user.id` is set after `create`.

## The model description

The library reads the description of your models from the generated client: fields, relations and unique constraints. It uses them to build filters, to find existing records in an upsert and to tell relations from JSON values. It keeps that description in memory.

## When it writes its own SQL

Most operations are Prisma calls. Two write SQL and run it with `$executeRawUnsafe` or `$queryRawUnsafe`:

- `upsertMany` on SQL databases, unless you set `useRawQuery: false`.
- `updateManyById` on SQL databases.

This SQL does not go through Prisma middleware or client extensions, and it converts values to text by its own rules. [Save in batches](page:guides/save-in-batches#values-that-raw-sql-changes) says which values change.

## Batches and parallelism

Batch operations split their input into groups. The size depends on the database. Groups can run at the same time when the connection pool has more than one connection. SQLite has one, so it runs them one after another. Inside a transaction `createMany`, `updateManyById`, `deleteByIds` and the raw upsert run one group at a time.
