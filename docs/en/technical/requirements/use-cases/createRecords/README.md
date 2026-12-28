---
id: UC-004
name: createRecords
title: Create records
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-004
layout: single
includes: 
extends: 
entryPoints: 
interface: api
---

# UC-004 Create records

Goal: Store one record or many, with their links.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Writing |

## Preconditions

- The library is configured.

## Postconditions

- Success: The record, or the number of records created.
- Failure: `create` throws. `createMany` logs the failed groups, and throws inside a transaction.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `create()` or `createMany(items)` | Turns relations into links or nested creates |
| 2 |  | For a list, removes repeated unique values and splits it into groups |
| 3 |  | Writes, then links the list relations |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 3 | A group of a list fails | Logs it and counts only what was created. Inside a transaction, throws | Returns the number, or ends |
| A2 | 3 | `create` is rejected | Throws the Prisma error | Ends |
| A3 | 1 | One record with `create()` | Processes its relations and calls Prisma once | Returns the record |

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

state "createRecords" as createRecords {
  state "Developer turn" as Request
  state amount <<choice>>
  state "One record written" as Single
  state "Groups written" as Groups
  state "Failed group logged" as Logged
  state "Relations linked" as Linked
  state "Prisma error thrown" as Failed

  [*] -down[bold]-> Request
  Request -down[bold]-> amount
  amount -down-> Single : [one] A3
  amount -down[bold]-> Groups : [list]
  Single -down[dashed]-> Failed : error: [rejected] A2
  Failed -down-> [*]
  Groups -down-> Logged : error: A1
  Groups -down[bold]-> Linked
  Logged -down-> Linked
  Single -down-> [*]
  Linked -down[bold]-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `Entity` | entity | Values to store | main, A1, A2, A3 |
| `BatchController` | control | Groups, writes and links | main, A1, A2, A3 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Developer" as Developer
participant BaseEntityBatch
participant DataUtils
participant "Prisma" as Prisma
Developer -> BaseEntityBatch : createMany(items)
BaseEntityBatch -> DataUtils : extractManyToManyRelations()
BaseEntityBatch -> DataUtils : processRelations()
loop each group
  BaseEntityBatch -> Prisma : createMany(group)
  opt A1
    note right of BaseEntityBatch : logError()
  end
end
opt list relations
  BaseEntityBatch -> Prisma : findMany(OR)
  BaseEntityBatch -> DataUtils : applyManyToManyRelations()
  DataUtils -> Prisma : update()
end
BaseEntityBatch --> Developer : number created
opt A2: create() is rejected
  BaseEntity --> Developer : error
end
@enduml
```

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `BaseEntity.create` | method | `src/core/base-entity.ts:249` | main, A1, A2, A3 |
| `BaseEntityBatch.createMany` | method | `src/core/base-entity-batch.ts:118` | main, A1, A2, A3 |
| `DataUtils.processRelations` | method | `src/core/data-utils.ts:152` | main, A1, A2, A3 |
| `DataUtils.applyManyToManyRelations` | method | `src/core/data-utils.ts:423` | main, A1, A2, A3 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `BaseEntity.create` | `src/core/base-entity.ts:249` | read |
| `BaseEntityBatch.createMany` | `src/core/base-entity-batch.ts:118` | read |
| `DataUtils.processRelations` | `src/core/data-utils.ts:152` | read |
| `DataUtils.applyManyToManyRelations` | `src/core/data-utils.ts:423` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0041 | main, A1, A2, A3 | `tests/base-entity.test.ts` | passes with SQLite |
| TC-0042 | main, A1, A2, A3 | `tests/integration/many-to-many.integration.test.ts` | passes with SQLite |
