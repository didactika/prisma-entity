---
id: UC-001
name: configureLibrary
title: Configure the library
actor: Developer
package: Setup
status: draft
origin: code
sourceOfTruth: code
requirement: RF-001
layout: single
includes: 
extends: 
entryPoints: configurePrisma, getPrismaInstance, isPrismaConfigured, resetPrismaConfiguration, getConnectionPoolSize, getMaxConcurrency, isParallelEnabled
interface: api
---

# UC-001 Configure the library

Goal: Give the library the Prisma client and the options it works with.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Setup |

## Preconditions

- A generated Prisma client exists.

## Postconditions

- Success: Later operations use the client and the options.
- Failure: The configuration does not change.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `configurePrisma(prisma, config)` | Validates the options and merges them into the global ones |
| 2 |  | Keeps the client, drops the detected provider and creates the rate limiter |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | No client or an invalid option | Throws an `Error` | Ends |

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

state "configureLibrary" as configureLibrary {
  state "Not configured" as Unconfigured
  state valid <<choice>>
  state "Configured" as Configured
  state "Error thrown" as Refused

  [*] -down[bold]-> Unconfigured
  Unconfigured -down[bold]-> valid : configurePrisma
  valid -down[bold]-> Configured : [valid]
  valid -down[dashed]-> Refused : error: [options not valid] A1
  Refused -down-> [*]
  Configured -up-> Unconfigured : reset
  Configured -down[bold]-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `PrismaConfig` | entity | Options of the library | main, A1 |
| `ConfigurationApi` | boundary | `configurePrisma` and its companions | main, A1 |

## Design

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `configurePrisma` | function | `src/core/config.ts:141` | main, A1 |
| `getConnectionPoolSize` | function | `src/core/config.ts:281` | main, A1 |
| `createRateLimiter` | function | `src/core/rate-limiter.ts:190` | main, A1 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `configurePrisma` | `src/core/config.ts:141` | read |
| `getConnectionPoolSize` | `src/core/config.ts:281` | read |
| `createRateLimiter` | `src/core/rate-limiter.ts:190` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0011 | main, A1 | `tests/config.test.ts` | passes with SQLite |
