---
id: UC-008
name: runAtomicOperations
title: Run operations atomically
actor: Developer
package: Transactions
status: draft
origin: code
sourceOfTruth: code
requirement: RF-008
layout: single
includes: 
extends: 
entryPoints: runTransaction, getActiveTransaction, isInTransaction
interface: api
---

# UC-008 Run operations atomically

Goal: Save several operations together or none.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Transactions |

## Preconditions

- No transaction is active.

## Postconditions

- Success: The writes are committed and the value of the function is returned.
- Failure: An error thrown by the function rolls back.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `runTransaction(fn, options)` | Opens an interactive transaction and keeps its client in the async context |
| 2 | Calls entity methods inside `fn` | Uses the transaction client |
| 3 |  | Commits |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 2 | `fn` throws | Rolls back and rethrows | Ends |
| A2 | 1 | A transaction is already active | Throws an `Error` | Ends |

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

state "runAtomicOperations" as runAtomicOperations {
  state "Developer turn" as Request
  state active <<choice>>
  state "Transaction open" as Open
  state outcome <<choice>>
  state "Committed" as Committed
  state "Rolled back" as RolledBack
  state "Error thrown" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> active : runTransaction
  active -down[bold]-> Open : [none active]
  active -down[dashed]--> Refused : error: [nested] A2
  Refused -down-> [*]
  Open -down[bold]-> outcome : fn
  outcome -down[bold]-> Committed : [returns]
  outcome -down[dashed]--> RolledBack : error: [throws] A1
  Committed -down[bold]-> [*]
  RolledBack -down-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `Transaction` | entity | Client bound to one transaction | main, A1, A2 |
| `TransactionController` | control | Opens it and shares it | main, A1, A2 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Developer" as Developer
participant runTransaction
participant "Prisma" as Prisma
participant BaseEntity
Developer -> runTransaction : runTransaction(fn)
runTransaction -> Prisma : $transaction(callback)
Prisma -> Developer : fn(tx)
Developer -> BaseEntity : create()
BaseEntity -> Prisma : tx.model.create()
alt fn throws
  Prisma --> Developer : rollback and error
else
  Prisma --> Developer : commit and result
end
@enduml
```

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `runTransaction` | function | `src/core/transaction-context.ts:96` | main, A1, A2 |
| `resolveModel` | function | `src/core/utils/transaction-utils.ts:45` | main, A1, A2 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `runTransaction` | `src/core/transaction-context.ts:96` | read |
| `resolveModel` | `src/core/utils/transaction-utils.ts:45` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0081 | main, A1, A2 | `tests/transaction.test.ts` | passes with SQLite |
