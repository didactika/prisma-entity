---
title: API
summary: The classes, functions and types that the package exports.
order: 1
---

## `BaseEntity<TModel>`

A subclass sets `static readonly model`. `tx` is a Prisma transaction client.

### Instance methods

| Method | Returns |
|---|---|
| `create(options?)` | The created record |
| `update(options?)` | The updated record. Needs `id` |
| `delete(options?)` | The `id`, or `0` when it fails. Needs `id` |
| `findByFilter(filter, options?)` | As the static method |
| `countByFilter(filter, options?)` | As the static method |
| `toObject()` | The values with the names of the model |
| `toJson()` | The same as indented JSON |

`options` is `{ tx? }` for the writes.

### Static methods

| Method | Returns |
|---|---|
| `findByFilter(filter, options?)` | A list, one record or `null`, or a page |
| `countByFilter(filter, options?)` | A number |
| `upsert(data, options?)` | The record |
| `createMany(items, options?)` | The number created |
| `upsertMany(items, options?)` | `{ counts, items }` |
| `updateManyById(items, options?)` | The number updated |
| `updateByFilter(filter, data, options?)` | The number updated |
| `deleteByFilter(filter, options?)` | The number deleted |
| `deleteByIds(ids, options?)` | The number deleted |
| `getModelInformation(modelName?)` | The description of the model |

`updateByFilter` and `deleteByFilter` throw when part of `filter` or `search` cannot be applied. On SQL databases, `updateManyById` and `upsertMany` with raw SQL throw on a key that is not a field of the model.

## Options

### `findByFilter`

| Option | Type | Meaning |
|---|---|---|
| `onlyOne` | `boolean` | Return the first record or `null` |
| `relationsToInclude` | `NestedRelations` | Relations to load, or `'*'` |
| `search` | `Search.Input` | [Search](page:reference/search) tree |
| `orderBy` | `OrderBy` | One `{ field: 'asc' \| 'desc' }` or a list |
| `pagination` | `{ page, pageSize, take, skip }` | Page to return |
| `parallel`, `concurrency`, `rateLimit` | `boolean`, `number`, `number` | For searches that run several queries |
| `tx` | `TransactionClient` | Transaction to use |

`deleteByFilter` and `updateByFilter` read `search` and `tx`. `countByFilter` reads `tx`.

### Batch methods

| Option | Methods | Default | Meaning |
|---|---|---|---|
| `parallel` | `createMany`, `upsertMany`, `updateManyById`, `deleteByIds` | On | `false` runs the groups one by one |
| `concurrency` | The same | The pool size | Groups at the same time |
| `tx` | The same | None | Transaction to use. See [Use transactions](page:guides/use-transactions#use-your-own-transaction) |
| `skipDuplicates` | `createMany` | `false` | Skip records that collide. See [Create many](page:guides/save-in-batches#create-many) |
| `handleRelations` | `createMany`, `upsertMany`, `update` | `true`, `false` in `update` | Write the links of list relations |
| `keyTransformTemplate` | `createMany`, `upsert`, `upsertMany` | `name => name + 'Id'` | Name of the foreign key of a relation |
| `useRawQuery` | `upsertMany` | The global setting | Raw SQL or Prisma calls |
| `hooks` | `upsertMany` | None | `before` and `after` |

`upsert` takes `keyTransformTemplate` and `tx`.

## Functions

| Function | Does |
|---|---|
| `configurePrisma(prisma, config?)` | Sets the client and the [configuration](page:reference/configuration) |
| `getPrismaInstance()` | Returns the client |
| `isPrismaConfigured()` | Tells if there is one |
| `resetPrismaConfiguration()` | Removes the client and restores the defaults |
| `runTransaction(fn, options?)` | Runs `fn` in an interactive transaction |
| `getActiveTransaction()`, `isInTransaction()` | Current transaction |
| `anyOf(fields, condition)`, `allOf(fields, condition)` | Build search nodes |
| `getConnectionPoolSize()`, `getMaxConcurrency()`, `isParallelEnabled()` | Parallelism in use |

## Decorator

`Property()` declares a property that stores its value in a field with `_`. It is a legacy TypeScript decorator.

## Types

| Type | Is |
|---|---|
| `Search.Input`, `Search.Node`, `Search.Condition`, `Search.Operator`, `Search.RelationQuantifier`, `Search.Comparable` | The search tree |
| `FindByFilterOptions.Options`, `PaginationOptions`, `PaginatedResponse<T>`, `NestedRelations`, `OrderBy` | Read options and answers |
| `PrismaConfig`, `UpsertManyHooks`, `UpsertManyHookContext`, `UpsertManyBeforeHookPayload`, `UpsertManyAfterHookPayload`, `UpsertManyResultSummary` | Configuration and hooks |
| `TransactionClient`, `TransactionOptions`, `EntityOperationOptions`, `IBaseEntity` | Transactions and the entity contract |

## Model and search utilities

| Export | Holds |
|---|---|
| `ModelUtils` | Model description, unique constraints, include trees, dependency order, paths between models |
| `SearchResolver`, `SearchUtils` | Turn a search or a plain filter into a Prisma `where` |
| `DataUtils`, `ObjectUtils`, `ConditionUtils` | Preparation of values and relations |

```ts
import { ModelUtils, SearchResolver } from '@didactika/prisma-entity';

console.log(ModelUtils.findPathToParentModel('Post', 'User'));
console.log(ModelUtils.getUniqueConstraints('User'));
console.log(SearchResolver.resolve({ field: 'name', like: 'ada' }));
```

## Lower level exports

The package also exports the pieces that the entities use. An application rarely needs them.

| Area | Exports |
|---|---|
| Classes behind the methods | `BaseEntityBatch`, `BaseEntityQuery`, `BaseEntityHelpers` |
| Raw upsert | `executeRawUpsertBatch`, `getUpsertMetadata`, `clearUpsertMetadataCache`, `buildPostgreSQLUpsert`, `buildMySQLUpsert`, `buildSQLiteUpsert`, `buildSQLServerUpsert`, `buildPreCountQuery`, `parseUpsertResults` |
| Database | `getDatabaseProvider`, `getDatabaseProviderCached`, `clearDatabaseProviderCache`, `getDatabaseDialect`, `getDatabaseCapabilities`, `supportsFeature`, `quoteIdentifier`, `formatBoolean` |
| Batches and retries | `createBatches`, `processBatches`, `getBatchSize`, `getOptimalBatchSize`, `BATCH_SIZE_CONFIG`, `estimateBatchMemoryUsage`, `isBatchSafe`, `createBatchMetrics`, `withRetry`, `DEFAULT_RETRY_CONFIG` |
| Large `OR` queries | `needsOrBatching`, `createOrBatches`, `executeWithOrBatching`, `deduplicateResults`, `getOptimalOrBatchSize`, `calculateOrPlaceholders`, `isOrQuerySafe` |
| Parallel work and rate limit | `executeInParallel`, `chunkForParallel`, `getOptimalConcurrency`, `shouldUseParallel`, `createParallelMetrics`, `ParallelMetricsTracker`, `RateLimiter`, `TokenBucketRateLimiter`, `createRateLimiter` |
| Values | `isObject`, `isEmpty`, `isValidValue`, `hasPrismaOperations`, `isNonEmptyArray`, `shouldSkipField`, `normalizeValue`, `deepEqual`, `deepEqualArrays`, `deepEqualObjects`, `hasChanges`, `fieldHasChanged`, `isDecimalLike`, `numbersAreEqual` |
| Errors | `logError`, `isUniqueConstraintError`, `handleUniqueConstraintError`, `withErrorHandling` |

`withRetry` retries an operation whose error message mentions a timeout, a connection or a lock. The entity methods do not use it.
