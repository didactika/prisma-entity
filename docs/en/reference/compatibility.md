---
title: Compatibility
summary: Supported versions of Node.js and Prisma, databases and how they are tested, and major versions.
order: 5
---

## Runtime

| | Versions |
|---|---|
| Node.js | 18.18 or later, as Prisma 6 requires. The tests run on Node.js 20 |
| `@prisma/client` | `>=6.0.0 <7.0.0` |
| Module formats | CommonJS and ES modules |

## Databases

| Database | Tested on every pull request |
|---|---|
| SQLite | Yes |
| MySQL 8.0 | Yes |
| PostgreSQL 15 | Yes |
| MongoDB 7 | Yes |
| SQL Server 2022 | Yes |

Differences by database:

- PostgreSQL skips collisions in `createMany` within the statement. The other databases write the group again one record at a time.
- SQLite accepts fewer parameters in a query than a long `notIn` needs. See [Long lists](page:reference/search#long-lists).
- The SQL Server connector of Prisma 6 has no enums, no lists of scalars and no `Json` type, so none of them is tested there.
- SQL Server accepts 2,100 parameters in a query. See [Long lists](page:reference/search#long-lists).
- SQL Server rejects schemas with more than one cascade path to a table. Prisma asks for `NoAction` on one of the relations.
- On SQL Server, `upsertMany` does not send the value of an `autoincrement()` id when it inserts a record. The database generates it.
- `upsertMany` writes raw SQL on SQL databases. On MongoDB it uses Prisma calls.
- JSON filtering depends on the database. See [Search](page:reference/search#json-columns-and-embedded-documents).
- MongoDB needs a replica set for transactions, as Prisma requires.

## Versions of the library

| Version | Status |
|---|---|
| 3.x | Current |
| 2.x | Maintenance only |
| 1.x and earlier | Not supported |

[Move from 2.x](page:guides/move-from-2x) lists what changes. The [changelog](https://github.com/didactika/prisma-entity/blob/v3.x/CHANGELOG.md) has every release.
