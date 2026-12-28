---
id: UC-005
name: updateRecords
title: Update records
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-005
layout: single
includes: 
extends: 
entryPoints: 
interface: api
---

# UC-005 Update records

Goal: Change one record, many by id, or every record that matches.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Writing |

## Preconditions

- The library is configured. Changes by id carry the `id`.

## Postconditions

- Success: The updated record or the number of records changed.
- Failure: `update` throws. A database error in the other methods is logged and lowers the count, and `updateManyById` throws it inside a transaction.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `update()`, `updateManyById()` or `updateByFilter()` | Prepares the values and foreign keys |
| 2 |  | `update` and `updateByFilter` call Prisma |
| 3 |  | Returns the record or the count |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | `updateManyById` on a SQL database | Writes one `UPDATE` with `CASE` per group | Returns at step 3 |
| A2 | 2 | `updateManyById` on MongoDB | Updates in transactions of 100 | Returns at step 3 |
| A3 | 1 | No `id` in `update()`, a key that is not a field in `updateManyById()` on SQL, or a condition that `updateByFilter()` cannot apply | Throws an `Error` | Ends |
| A4 | 1 | Many records with `updateManyById()` | Groups the items and chooses by database | Goes on with A1 or A2 |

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

state "updateRecords" as updateRecords {
  state "Developer turn" as Request
  state method <<choice>>
  state "Prisma update" as Calls
  state store <<choice>>
  state "UPDATE with CASE" as Sql
  state "Transactions of 100" as Mongo
  state "Record or count returned" as Returned
  state "Error thrown" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> method
  method -down[bold]-> Calls : update, updateByFilter
  method -down--> store : [many by id] A4
  method -down[dashed]-> Refused : error: [invalid input] A3
  Refused -down-> [*]
  store -down-> Sql : [SQL] A1
  store -down-> Mongo : [MongoDB] A2
  Calls -down[bold]-> Returned
  Sql -down-> Returned
  Mongo -down-> Returned
  Returned -down[bold]-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `Entity` | entity | Changes to apply | main, A1, A2, A3, A4 |
| `UpdateController` | control | Chooses Prisma calls or SQL | main, A1, A2, A3, A4 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Developer" as Developer
participant BaseEntityBatch
participant BaseEntityHelpers
participant "Prisma" as Prisma
Developer -> BaseEntityBatch : updateManyById(items)
BaseEntityBatch -> BaseEntityHelpers : prepareUpdateList()
alt SQL
  loop each group
    BaseEntityBatch -> BaseEntityHelpers : buildUpdateQuery()
    BaseEntityBatch -> Prisma : $executeRawUnsafe()
  end
else MongoDB
  BaseEntityBatch -> Prisma : $transaction(update...)
end
BaseEntityBatch --> Developer : number updated
opt A3: invalid input
  BaseEntity --> Developer : error
end
@enduml
```

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `BaseEntity.update` | method | `src/core/base-entity.ts:568` | main, A1, A2, A3, A4 |
| `BaseEntity.updateByFilter` | method | `src/core/base-entity.ts:789` | main, A1, A2, A3, A4 |
| `BaseEntityBatch.updateManyById` | method | `src/core/base-entity-batch.ts:1670` | main, A1, A2, A3, A4 |
| `BaseEntityHelpers.buildUpdateQuery` | method | `src/core/base-entity-helpers.ts:378` | main, A1, A2, A3, A4 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `BaseEntity.update` | `src/core/base-entity.ts:568` | read |
| `BaseEntity.updateByFilter` | `src/core/base-entity.ts:789` | read |
| `BaseEntityBatch.updateManyById` | `src/core/base-entity-batch.ts:1670` | read |
| `BaseEntityHelpers.buildUpdateQuery` | `src/core/base-entity-helpers.ts:378` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0051 | main, A1, A2, A3, A4 | `tests/base-entity.test.ts` | passes with SQLite |
| TC-0052 | main, A1, A2, A3, A4 | `tests/integration/base-entity.integration.test.ts` | passes with SQLite |
