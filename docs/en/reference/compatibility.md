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
| SQL Server | No. The code has a path for it |

Differences by database:

- PostgreSQL and MySQL skip collisions in `createMany` within the statement. SQLite, SQL Server and MongoDB write the group again one record at a time.
- On MySQL, `createMany` with `skipDuplicates` also hides foreign key violations.
- On SQLite, a `notIn` list of 1,000 to 10,000 values can exceed the parameters of a query.
- `upsertMany` writes raw SQL on SQL databases. On MongoDB it uses Prisma calls and does not write the links of list relations.
- JSON filtering depends on the database. See [Search](page:reference/search#json-columns-and-embedded-documents).
- MongoDB needs a replica set for transactions, as Prisma requires.

## Versions of the library

| Version | Status |
|---|---|
| 3.x | Current |
| 2.x | Maintenance only |
| 1.x and earlier | Not supported |

[Move from 2.x](page:guides/move-from-2x) lists what changes. The [changelog](https://github.com/didactika/prisma-entity/blob/v3.x/CHANGELOG.md) has every release.
