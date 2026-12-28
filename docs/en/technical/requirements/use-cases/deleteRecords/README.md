---
id: UC-007
name: deleteRecords
title: Delete records
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-007
layout: single
includes: 
extends: 
entryPoints: 
interface: api
---

# UC-007 Delete records

Goal: Delete one record, many by id, or every record that matches.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Writing |

## Preconditions

- The library is configured.

## Postconditions

- Success: The deleted `id` or the number of records deleted.
- Failure: Logs the error and returns `0` or a lower number.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `delete()`, `deleteByIds()` or `deleteByFilter()` | Builds the condition, in groups for a list of ids |
| 2 |  | Calls Prisma and returns the `id` or the count |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | The database rejects it | Logs the error | Returns `0` or what was deleted |
| A2 | 1 | No `id` in `delete()`, or a condition that `deleteByFilter()` cannot apply | Throws an `Error` | Ends |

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

state "deleteRecords" as deleteRecords {
  state "Developer turn" as Request
  state valid <<choice>>
  state "Deleting" as Deleting
  state "Error logged" as Logged
  state "Count or id returned" as Deleted
  state "Error thrown" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> valid : delete, deleteByFilter
  valid -down[bold]-> Deleting : [condition]
  valid -down[dashed]--> Refused : error: [invalid input] A2
  Refused -down-> [*]
  Deleting -down[bold]-> Deleted
  Deleting -down[dashed]-> Logged : error: A1
  Logged -down-> Deleted
  Deleted -down[bold]-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `Entity` | entity | Record identified by `id` | main, A1, A2 |
| `DeleteController` | control | Builds and runs the deletion | main, A1, A2 |

## Design

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `BaseEntity.delete` | method | `src/core/base-entity.ts:640` | main, A1, A2 |
| `BaseEntity.deleteByFilter` | method | `src/core/base-entity.ts:670` | main, A1, A2 |
| `BaseEntityBatch.deleteByIds` | method | `src/core/base-entity-batch.ts:1807` | main, A1, A2 |
| `BaseEntityQuery.deleteByFilter` | method | `src/core/base-entity-query.ts:315` | main, A1, A2 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `BaseEntity.delete` | `src/core/base-entity.ts:640` | read |
| `BaseEntity.deleteByFilter` | `src/core/base-entity.ts:670` | read |
| `BaseEntityBatch.deleteByIds` | `src/core/base-entity-batch.ts:1807` | read |
| `BaseEntityQuery.deleteByFilter` | `src/core/base-entity-query.ts:315` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0071 | main, A1, A2 | `tests/base-entity.test.ts` | passes with SQLite |
| TC-0072 | main, A1, A2 | `tests/integration/null-filter.integration.test.ts` | passes with SQLite |
