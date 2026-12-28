---
id: UC-006
name: upsertRecords
title: Upsert records
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-006
layout: single
includes: 
extends: 
entryPoints: executeRawUpsertBatch, getUpsertMetadata, clearUpsertMetadataCache, buildPostgreSQLUpsert, buildMySQLUpsert, buildSQLiteUpsert, buildSQLServerUpsert, buildPreCountQuery, parseUpsertResults
interface: api
---

# UC-006 Upsert records

Goal: Create or update records matched by their unique fields.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Writing |

## Preconditions

- The model has a unique field, constraint or `id`.

## Postconditions

- Success: The record, or counts and ids of created, updated and unchanged records.
- Failure: Throws when nothing can be matched or every group fails.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `upsert(data)` or `upsertMany(items)` | Reads the unique constraints and prepares the values |
| 2 |  | Finds the stored records and runs the `before` hooks |
| 3 |  | Writes and runs the `after` hooks |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 3 | PostgreSQL, raw mode, all items with the same fields | Uses a temporary staging table | Returns the result |
| A2 | 3 | MongoDB or `useRawQuery: false` | Writes with Prisma calls | Returns the result |
| A3 | 1 | No unique constraint, or a key that is not a field in a raw `upsertMany()` | Throws an `Error` | Ends |

## Specification

![Specification](./specification.svg)

```plantuml specification
@startuml
!theme plain
skinparam linetype polyline
skinparam nodesep 100
skinparam ranksep 60
hide empty description
top to bottom direction

state "upsertRecords" as upsertRecords {
  state "Developer turn" as Request
  state unique <<choice>>
  state "Stored records found" as Matched
  state path <<choice>>
  state "SQL upsert" as Raw
  state "Staging table" as Staging
  state "Prisma calls" as Calls
  state "After hooks run" as Written
  state "Error thrown" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> unique : upsert, upsertMany
  unique -down[bold]-> Matched : [matchable]
  unique -down[dashed]-> Refused : error: [invalid input] A3
  Refused -down-> [*]
  Matched -down[bold]-> path : before
  path -down--> Staging : [PostgreSQL] A1
  path -down[bold]-> Raw : [other SQL]
  path -down-> Calls : [MongoDB] A2
  Raw -down[bold]-> Written
  Staging -down-> Written
  Calls -down-> Written
  Written -down[bold]-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `Entity` | entity | Values to write | main, A1, A2, A3 |
| `ModelDescription` | entity | Unique constraints and columns | main, A1, A2, A3 |
| `UpsertController` | control | Chooses the write path | main, A1, A2, A3 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Developer" as Developer
participant BaseEntityBatch
participant ModelUtils
participant "Prisma" as Prisma
Developer -> BaseEntityBatch : upsertMany(items)
BaseEntityBatch -> ModelUtils : getUniqueConstraints(model)
alt PostgreSQL, same fields
  BaseEntityBatch -> Prisma : staging table SQL
else other raw SQL
  BaseEntityBatch -> Prisma : findMany(OR)
  BaseEntityBatch -> Prisma : INSERT ... ON CONFLICT / MERGE
else MongoDB or useRawQuery: false
  BaseEntityBatch -> Prisma : findMany(OR)
  BaseEntityBatch -> Prisma : create() / update()
end
BaseEntityBatch --> Developer : counts, items
opt A3: invalid input
  BaseEntityBatch --> Developer : error
end
@enduml
```

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `BaseEntity.upsert` | method | `src/core/base-entity.ts:324` | main, A1, A2, A3 |
| `BaseEntityBatch.upsertMany` | method | `src/core/base-entity-batch.ts:419` | main, A1, A2, A3 |
| `executeRawUpsertBatch` | function | `src/core/upsert-utils.ts:996` | main, A1, A2, A3 |
| `executeMassivePostgresUpsert` | function | `src/core/upsert-utils.ts:763` | main, A1, A2, A3 |
| `ModelUtils.getUniqueConstraints` | method | `src/core/model-utils.ts:498` | main, A1, A2, A3 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `BaseEntity.upsert` | `src/core/base-entity.ts:324` | read |
| `BaseEntityBatch.upsertMany` | `src/core/base-entity-batch.ts:419` | read |
| `executeRawUpsertBatch` | `src/core/upsert-utils.ts:996` | read |
| `executeMassivePostgresUpsert` | `src/core/upsert-utils.ts:763` | read |
| `ModelUtils.getUniqueConstraints` | `src/core/model-utils.ts:498` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0061 | main, A1, A2, A3 | `tests/upsert.test.ts` | passes with SQLite |
| TC-0062 | main, A1, A2, A3 | `tests/integration/upsert-comparison.integration.test.ts` | passes with SQLite |
| TC-0063 | main, A1, A2, A3 | `tests/integration/massive-postgres-upsert.integration.test.ts` | passes with SQLite |
