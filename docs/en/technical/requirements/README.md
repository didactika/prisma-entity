---
id: REQ
status: draft
origin: requirements
sourceOfTruth: model
---

# Requirements

- [Vision](./vision.md)
- [Actors](./actors.md)
- [Requirements catalogue](./requirements.md)

## Use cases

<!-- use-cases:start -->

8 use cases, 1 actor.

| ID | Use case | Actor | Package | Requirement | Analysis | Design | Implementation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC-001 | [Configure the library](./use-cases/configureLibrary/README.md) | Developer | Setup | RF-001 | [analysis](./use-cases/configureLibrary/README.md#analysis) | [design](./use-cases/configureLibrary/README.md#design) | [implementation](./use-cases/configureLibrary/README.md#implementation) | draft |
| UC-002 | [Define an entity](./use-cases/defineEntity/README.md) | Developer | Setup | RF-002 | [analysis](./use-cases/defineEntity/README.md#analysis) | [design](./use-cases/defineEntity/README.md#design) | [implementation](./use-cases/defineEntity/README.md#implementation) | draft |
| UC-003 | [Find records](./use-cases/findRecords/README.md) | Developer | Reading | RF-003 | [analysis](./use-cases/findRecords/README.md#analysis) | [design](./use-cases/findRecords/README.md#design) | [implementation](./use-cases/findRecords/README.md#implementation) | draft |
| UC-004 | [Create records](./use-cases/createRecords/README.md) | Developer | Writing | RF-004 | [analysis](./use-cases/createRecords/README.md#analysis) | [design](./use-cases/createRecords/README.md#design) | [implementation](./use-cases/createRecords/README.md#implementation) | draft |
| UC-005 | [Update records](./use-cases/updateRecords/README.md) | Developer | Writing | RF-005 | [analysis](./use-cases/updateRecords/README.md#analysis) | [design](./use-cases/updateRecords/README.md#design) | [implementation](./use-cases/updateRecords/README.md#implementation) | draft |
| UC-006 | [Upsert records](./use-cases/upsertRecords/README.md) | Developer | Writing | RF-006 | [analysis](./use-cases/upsertRecords/README.md#analysis) | [design](./use-cases/upsertRecords/README.md#design) | [implementation](./use-cases/upsertRecords/README.md#implementation) | draft |
| UC-007 | [Delete records](./use-cases/deleteRecords/README.md) | Developer | Writing | RF-007 | [analysis](./use-cases/deleteRecords/README.md#analysis) | [design](./use-cases/deleteRecords/README.md#design) | [implementation](./use-cases/deleteRecords/README.md#implementation) | draft |
| UC-008 | [Run operations atomically](./use-cases/runAtomicOperations/README.md) | Developer | Transactions | RF-008 | [analysis](./use-cases/runAtomicOperations/README.md#analysis) | [design](./use-cases/runAtomicOperations/README.md#design) | [implementation](./use-cases/runAtomicOperations/README.md#implementation) | draft |

### Use-case diagram

![Use cases](./use-case-overview.svg)

<!-- use-cases:end -->

The index is generated from the use-case cards by `index`. Each card is one file with its flows, diagrams, analysis, design, code and tests.
