---
id: RQ
status: draft
origin: code
sourceOfTruth: code
---

# Requirements catalogue

## Functional

| ID | Requirement | Priority | Origin | Confirmed by | Use cases |
| --- | --- | --- | --- | --- | --- |
| RF-001 | The library receives a Prisma client and global options before any operation | Must | code | observed `src/core/config.ts:141` | `configureLibrary()` |
| RF-002 | A class can stand for a Prisma model and hold its values | Must | code | observed `src/core/base-entity.ts:50` | `defineEntity()` |
| RF-003 | Records can be read and counted by equality and by a boolean search, with order, pages and relations | Must | code | observed `src/core/base-entity.ts:127` | `findRecords()` |
| RF-004 | One record or a list of records can be created, linking related records | Must | code | observed `src/core/base-entity.ts:249` | `createRecords()` |
| RF-005 | Records can be changed by id, one or many, and by filter and search | Must | code | observed `src/core/base-entity.ts:560` | `updateRecords()` |
| RF-006 | One record or a list is created or updated according to its unique fields, and the caller learns which | Must | code | observed `src/core/base-entity.ts:324` | `upsertRecords()` |
| RF-007 | Records can be deleted by id, one or many, and by filter and search | Must | code | observed `src/core/base-entity.ts:640` | `deleteRecords()` |
| RF-008 | Several entity operations can share one transaction | Must | code | observed `src/core/transaction-context.ts:96` | `runAtomicOperations()` |

## Non-functional

| ID | Quality attribute | Requirement | Measure | Priority |
| --- | --- | --- | --- | --- |
| RNF-001 | Portability | The integration suite runs on SQLite, MySQL, PostgreSQL and MongoDB | `.github/workflows/ci.yml:51` | Must |

## Business rules

The rules are in the [domain model](../domain/README.md).
