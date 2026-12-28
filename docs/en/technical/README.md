# Technical documentation

For whoever changes the library. The guides explain how to use it.

## Parts

![Parts of the library and the main dependencies between them](./components.svg)

## Where to change each behavior

| File in `src/core` | Owns |
| --- | --- |
| `config.ts` | Client, options, pool size, concurrency |
| `base-entity.ts` | Public methods of an entity |
| `base-entity-query.ts` | Find, count, delete and update by filter |
| `search-resolver.ts` | Search tree to Prisma `where` |
| `base-entity-batch.ts` | Batch writes and their relations |
| `upsert-utils.ts` | SQL of the upsert for each database |
| `data-utils.ts` | Relation values and links |
| `model-utils.ts` | Model description, constraints, include trees |
| `transaction-context.ts` | Transaction shared through the async context |

## Contents

- [Requirements and use cases](./requirements/README.md)
- [Domain model](./domain/README.md) and [glossary](./domain/glossary.md)
- [Traceability](./quality/traceability.csv) and [open questions](./quality/open-questions.md)
