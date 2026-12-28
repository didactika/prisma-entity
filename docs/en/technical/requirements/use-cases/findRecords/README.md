---
id: UC-003
name: findRecords
title: Find records
actor: Developer
package: Reading
status: draft
origin: code
sourceOfTruth: code
requirement: RF-003
layout: single
includes: 
extends: 
entryPoints: anyOf, allOf
interface: api
---

# UC-003 Find records

Goal: Read and count records by filter and search tree.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Reading |

## Preconditions

- The library is configured.

## Postconditions

- Success: Returns records, one record, `null`, a page or a count.
- Failure: The Prisma error reaches the caller.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `findByFilter(filter, options)` | Builds the include tree and the `where` clause |
| 2 |  | Runs the query, and a count when a page is asked for |
| 3 |  | Returns the shape asked for |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | The `where` clause is only an `OR` | Reads all matches, sorts and slices in memory | Returns at step 3 |
| A2 | 2 | An `in` or `notIn` list with more than 10,000 values can be split | Runs one query per chunk, combines the results, sorts and pages them in memory | Returns at step 3 |
| A3 | 2 | The database rejects the query | Throws the Prisma error | Ends |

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

state "findRecords" as findRecords {
  state "Developer turn" as Request
  state kind <<choice>>
  state "Database pages" as Paged
  state "Sorted in memory" as Memory
  state "One query per chunk" as Chunked
  state "Records returned" as Returned
  state "Prisma error thrown" as Failed

  [*] -down[bold]-> Request
  Request -down[bold]-> kind : findByFilter
  kind -down[bold]-> Paged : [other]
  kind -down--> Memory : [only OR] A1
  kind -down-> Chunked : [long list] A2
  Paged -down[bold]-> Returned
  Memory -down-> Returned
  Chunked -down-> Returned
  Paged -down[dashed]-> Failed : error: [rejected] A3
  Failed -down-> [*]
  Returned -down[bold]-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `SearchTree` | entity | Conditions joined by `and`, `or` and `not` | main, A1, A2, A3 |
| `ModelDescription` | entity | Fields and relations of the model | main, A1, A2, A3 |
| `QueryController` | control | Turns the request into queries | main, A1, A2, A3 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Developer" as Developer
participant BaseEntity
participant BaseEntityQuery
participant SearchResolver
participant "Prisma" as Prisma
Developer -> BaseEntity : findByFilter()
BaseEntity -> BaseEntityQuery : findByFilter()
BaseEntityQuery -> SearchResolver : merge()
SearchResolver --> BaseEntityQuery : where
alt long in or notIn
  loop A2
    BaseEntityQuery -> Prisma : findMany(chunk)
  end
  BaseEntityQuery -> BaseEntityQuery : sortResults()
else where is only an OR
  BaseEntityQuery -> Prisma : findMany({ OR })
  BaseEntityQuery -> BaseEntityQuery : sortResults()
else
  BaseEntityQuery -> Prisma : findMany(take, skip)
  BaseEntityQuery -> Prisma : count(where)
end
BaseEntityQuery --> Developer : records or page
opt A3: the database rejects the query
  BaseEntityQuery --> Developer : error
end
@enduml
```

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `BaseEntity.findByFilter` | method | `src/core/base-entity.ts:129` | main, A1, A2, A3 |
| `BaseEntity.countByFilter` | method | `src/core/base-entity.ts:150` | main, A1, A2, A3 |
| `BaseEntityQuery.findByFilter` | method | `src/core/base-entity-query.ts:47` | main, A1, A2, A3 |
| `SearchResolver.resolve` | method | `src/core/search-resolver.ts:65` | main, A1, A2, A3 |
| `ModelUtils.getIncludesTree` | method | `src/core/model-utils.ts:392` | main, A1, A2, A3 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `BaseEntity.findByFilter` | `src/core/base-entity.ts:129` | read |
| `BaseEntity.countByFilter` | `src/core/base-entity.ts:150` | read |
| `BaseEntityQuery.findByFilter` | `src/core/base-entity-query.ts:47` | read |
| `SearchResolver.resolve` | `src/core/search-resolver.ts:65` | read |
| `ModelUtils.getIncludesTree` | `src/core/model-utils.ts:392` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0031 | main, A1, A2, A3 | `tests/search-resolver.test.ts` | passes with SQLite |
| TC-0032 | main, A1, A2, A3 | `tests/integration/search-tree.integration.test.ts` | passes with SQLite |
| TC-0033 | main, A1, A2, A3 | `tests/integration/null-filter.integration.test.ts` | passes with SQLite |
