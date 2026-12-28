---
title: API
summary: Las clases, funciones y tipos que exporta el paquete.
order: 1
---

## `BaseEntity<TModel>`

Una subclase asigna `static readonly model`. `tx` es un cliente de transacción de Prisma.

### Métodos de instancia

| Método | Devuelve |
|---|---|
| `create(options?)` | El registro creado |
| `update(options?)` | El registro actualizado. Necesita `id` |
| `delete(options?)` | El `id`, o `0` si falla. Necesita `id` |
| `findByFilter(filter, options?)` | Como el método estático |
| `countByFilter(filter, options?)` | Como el método estático |
| `toObject()` | Los valores con los nombres del modelo |
| `toJson()` | Lo mismo como JSON con sangría |

`options` es `{ tx? }` en las escrituras.

### Métodos estáticos

| Método | Devuelve |
|---|---|
| `findByFilter(filter, options?)` | Una lista, un registro o `null`, o una página |
| `countByFilter(filter, options?)` | Un número |
| `upsert(data, options?)` | El registro |
| `createMany(items, options?)` | El número de creados |
| `upsertMany(items, options?)` | `{ counts, items }` |
| `updateManyById(items, options?)` | El número de actualizados |
| `updateByFilter(filter, data, options?)` | El número de actualizados |
| `deleteByFilter(filter, options?)` | El número de borrados |
| `deleteByIds(ids, options?)` | El número de borrados |
| `getModelInformation(modelName?)` | La descripción del modelo |

`updateByFilter` y `deleteByFilter` lanzan un error cuando no se puede aplicar parte de `filter` o `search`. En bases de datos SQL, `updateManyById` y `upsertMany` con SQL directo lanzan un error ante una clave que no es un campo del modelo.

## Opciones

### `findByFilter`

| Opción | Tipo | Significado |
|---|---|---|
| `onlyOne` | `boolean` | Devolver el primer registro o `null` |
| `relationsToInclude` | `NestedRelations` | Relaciones que cargar, o `'*'` |
| `search` | `Search.Input` | Árbol de [búsqueda](page:reference/search) |
| `orderBy` | `OrderBy` | Un `{ field: 'asc' \| 'desc' }` o una lista |
| `pagination` | `{ page, pageSize, take, skip }` | Página que devolver |
| `parallel`, `concurrency`, `rateLimit` | `boolean`, `number`, `number` | Para búsquedas que ejecutan varias consultas |
| `tx` | `TransactionClient` | Transacción que usar |

`deleteByFilter` y `updateByFilter` leen `search` y `tx`. `countByFilter` lee `tx`.

### Métodos por lotes

| Opción | Métodos | Por defecto | Significado |
|---|---|---|---|
| `parallel` | `createMany`, `upsertMany`, `updateManyById`, `deleteByIds` | Activado | `false` ejecuta los grupos de uno en uno |
| `concurrency` | Los mismos | El tamaño del pool | Grupos a la vez |
| `tx` | Los mismos | Ninguna | Transacción que usar. Consulte [Usar transacciones](page:guides/use-transactions#usar-su-propia-transacción) |
| `skipDuplicates` | `createMany` | `false` | Omitir los registros que chocan. Consulte [Crear muchos](page:guides/save-in-batches#crear-muchos) |
| `handleRelations` | `createMany`, `upsertMany`, `update` | `true`, `false` en `update` | Escribir los enlaces de las relaciones de lista |
| `keyTransformTemplate` | `createMany`, `upsert`, `upsertMany` | `name => name + 'Id'` | Nombre de la clave foránea de una relación |
| `useRawQuery` | `upsertMany` | El ajuste global | SQL directo o llamadas a Prisma |
| `hooks` | `upsertMany` | Ninguno | `before` y `after` |

`upsert` admite `keyTransformTemplate` y `tx`.

## Funciones

| Función | Qué hace |
|---|---|
| `configurePrisma(prisma, config?)` | Asigna el cliente y la [configuración](page:reference/configuration) |
| `getPrismaInstance()` | Devuelve el cliente |
| `isPrismaConfigured()` | Indica si hay uno |
| `resetPrismaConfiguration()` | Quita el cliente y restaura los valores por defecto |
| `runTransaction(fn, options?)` | Ejecuta `fn` en una transacción interactiva |
| `getActiveTransaction()`, `isInTransaction()` | Transacción actual |
| `anyOf(fields, condition)`, `allOf(fields, condition)` | Construyen nodos de búsqueda |
| `getConnectionPoolSize()`, `getMaxConcurrency()`, `isParallelEnabled()` | Paralelismo en uso |

## Decorador

`Property()` declara una propiedad que guarda su valor en un campo con `_`. Es un decorador heredado de TypeScript.

## Tipos

| Tipo | Qué es |
|---|---|
| `Search.Input`, `Search.Node`, `Search.Condition`, `Search.Operator`, `Search.RelationQuantifier`, `Search.Comparable` | El árbol de búsqueda |
| `FindByFilterOptions.Options`, `PaginationOptions`, `PaginatedResponse<T>`, `NestedRelations`, `OrderBy` | Opciones de lectura y respuestas |
| `PrismaConfig`, `UpsertManyHooks`, `UpsertManyHookContext`, `UpsertManyBeforeHookPayload`, `UpsertManyAfterHookPayload`, `UpsertManyResultSummary` | Configuración y hooks |
| `TransactionClient`, `TransactionOptions`, `EntityOperationOptions`, `IBaseEntity` | Transacciones y contrato de la entidad |

## Utilidades de modelo y de búsqueda

| Exportación | Contiene |
|---|---|
| `ModelUtils` | Descripción de modelos, restricciones únicas, árboles de inclusión, orden de dependencias, rutas entre modelos |
| `SearchResolver`, `SearchUtils` | Convierten una búsqueda o un filtro plano en un `where` de Prisma |
| `DataUtils`, `ObjectUtils`, `ConditionUtils` | Preparación de valores y relaciones |

```ts
import { ModelUtils, SearchResolver } from '@didactika/prisma-entity';

console.log(ModelUtils.findPathToParentModel('Post', 'User'));
console.log(ModelUtils.getUniqueConstraints('User'));
console.log(SearchResolver.resolve({ field: 'name', like: 'ada' }));
```

## Exportaciones de bajo nivel

El paquete exporta además las piezas que usan las entidades. Una aplicación rara vez las necesita.

| Área | Exportaciones |
|---|---|
| Clases detrás de los métodos | `BaseEntityBatch`, `BaseEntityQuery`, `BaseEntityHelpers` |
| Upsert con SQL | `executeRawUpsertBatch`, `getUpsertMetadata`, `clearUpsertMetadataCache`, `buildPostgreSQLUpsert`, `buildMySQLUpsert`, `buildSQLiteUpsert`, `buildSQLServerUpsert`, `buildPreCountQuery`, `parseUpsertResults` |
| Base de datos | `getDatabaseProvider`, `getDatabaseProviderCached`, `clearDatabaseProviderCache`, `getDatabaseDialect`, `getDatabaseCapabilities`, `supportsFeature`, `quoteIdentifier`, `formatBoolean` |
| Lotes y reintentos | `createBatches`, `processBatches`, `getBatchSize`, `getOptimalBatchSize`, `BATCH_SIZE_CONFIG`, `estimateBatchMemoryUsage`, `isBatchSafe`, `createBatchMetrics`, `withRetry`, `DEFAULT_RETRY_CONFIG` |
| Consultas `OR` grandes | `needsOrBatching`, `createOrBatches`, `executeWithOrBatching`, `deduplicateResults`, `getOptimalOrBatchSize`, `calculateOrPlaceholders`, `isOrQuerySafe` |
| Trabajo en paralelo y límite de ritmo | `executeInParallel`, `chunkForParallel`, `getOptimalConcurrency`, `shouldUseParallel`, `createParallelMetrics`, `ParallelMetricsTracker`, `RateLimiter`, `TokenBucketRateLimiter`, `createRateLimiter` |
| Valores | `isObject`, `isEmpty`, `isValidValue`, `hasPrismaOperations`, `isNonEmptyArray`, `shouldSkipField`, `normalizeValue`, `deepEqual`, `deepEqualArrays`, `deepEqualObjects`, `hasChanges`, `fieldHasChanged`, `isDecimalLike`, `numbersAreEqual` |
| Errores | `logError`, `isUniqueConstraintError`, `handleUniqueConstraintError`, `withErrorHandling` |

`withRetry` reintenta una operación cuyo mensaje de error menciona un tiempo de espera, una conexión o un bloqueo. Los métodos de las entidades no la usan.
