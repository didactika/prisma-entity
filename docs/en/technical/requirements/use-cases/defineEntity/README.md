---
id: UC-002
name: defineEntity
title: Define an entity
actor: Developer
package: Setup
status: draft
origin: code
sourceOfTruth: code
requirement: RF-002
layout: single
includes: 
extends: 
entryPoints: Property
interface: api
---

# UC-002 Define an entity

Goal: Declare the class that stands for a Prisma model.

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Setup |

## Preconditions

- The model is in the generated client.

## Postconditions

- Success: Instances hold the values given to the constructor.
- Failure: A field declared without `declare` can lose its value.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Extends `BaseEntity` and sets `static model` |  |
| 2 | Declares properties with `@Property()` | Defines a getter and a setter over a field with `_` |
| 3 | Builds an instance from data | Assigns each key to the property or its private field |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 3 | The class has its own getter or setter | Writes the private field without running the setter | Ends |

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

state "defineEntity" as defineEntity {
  state "Class declared" as Declared
  state setter <<choice>>
  state "Set through the property" as Property
  state "Private field written" as Field
  state "Instance ready" as Ready

  [*] -down[bold]-> Declared
  Declared -down[bold]-> setter : new
  setter -down[bold]-> Property : [generated setter]
  setter -down-> Field : [own setter] A1
  Property -down[bold]-> Ready
  Field -down-> Ready
  Ready -down[bold]-> [*]
}

@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| `Entity` | entity | Values of one record | main, A1 |

## Design

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `BaseEntity.initializeProperties` | method | `src/core/base-entity.ts:52` | main, A1 |
| `Property` | decorator | `src/core/decorators/property.decorator.ts:24` | main, A1 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `BaseEntity.initializeProperties` | `src/core/base-entity.ts:52` | read |
| `Property` | `src/core/decorators/property.decorator.ts:24` | read |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-0021 | main, A1 | `tests/property-decorator.test.ts` | passes with SQLite |
| TC-0022 | main, A1 | `tests/base-entity.test.ts` | passes with SQLite |
