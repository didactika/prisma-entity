---
id: DOM
status: draft
origin: code
sourceOfTruth: code
---

# Domain model

Terms are defined in the [glossary](./glossary.md).

![Domain model](./domain-model.svg)

## Business rules

| ID | Rule | Entities | Source |
| --- | --- | --- | --- |
| RN-001 | In a read, a filter value that is empty adds no condition | SearchTree | `src/core/search-utils.ts:77` |
| RN-002 | An upsert matches by the unique constraints of the model | Entity, ModelDescription | `src/core/model-utils.ts:498` |
| RN-003 | Transactions do not nest | Transaction | `src/core/transaction-context.ts:101` |
| RN-004 | A delete or update by filter never leaves a condition out: it applies it or throws | SearchTree | `src/core/search-utils.ts:101` |
