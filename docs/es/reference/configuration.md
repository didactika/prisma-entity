---
title: Configuración
summary: Las opciones de configurePrisma, las variables de entorno y los valores que dependen de la base de datos.
order: 3
---

```ts
import { configurePrisma } from '@didactika/prisma-entity';
import { prisma } from './db';

configurePrisma(prisma, {
  maxConcurrency: 4,
  enableParallel: true,
  maxQueriesPerSecond: 50,
  upsertManyUseRawQuery: false,
  caseInsensitiveSearch: true,
  upsertManyHooks: {
    after: ({ modelName, result }) => console.log(modelName, result.total),
  },
});
```

La configuración es global. Una llamada posterior solo cambia las opciones que nombra.

## Opciones

| Opción | Tipo | Por defecto | Significado |
|---|---|---|---|
| `maxConcurrency` | Entero positivo | El tamaño del pool | Operaciones a la vez |
| `enableParallel` | `boolean` | `true` | `false` desactiva los grupos en paralelo, salvo en el upsert con SQL |
| `maxQueriesPerSecond` | Número positivo | `100` | Ritmo de las operaciones que se ejecutan en paralelo |
| `upsertManyUseRawQuery` | `boolean` | `true` | Valor por defecto de `useRawQuery` en `upsertMany` |
| `upsertManyHooks` | `{ before?, after? }` | Ninguno | Se ejecutan en cada `upsertMany` |
| `caseInsensitiveSearch` | `boolean` | `true` | [Mayúsculas](page:reference/search#mayúsculas) en los operadores de texto |
| `mongodb` | `{ nullMatchesMissing?: boolean }` | `{ nullMatchesMissing: false }` | En MongoDB, las condiciones `null` [coinciden también con los campos que faltan](page:reference/search#operadores). Está previsto que sea `true` por defecto en la 4.0 |

## Variables de entorno

| Variable | Para qué se lee |
|---|---|
| `DATABASE_URL` | El tamaño del pool, por `connection_limit`, `pool_size` o `maxPoolSize`. El tipo de base de datos, por su protocolo, solo cuando el cliente no lo indica |

La biblioteca toma el tipo de base de datos del cliente de Prisma. Solo lee ese nombre de variable: si su esquema usa otro y configura parámetros del pool, defina también `DATABASE_URL` con el mismo valor. Protocolos conocidos: `postgresql`, `postgres`, `mysql`, `file`, `sqlite`, `sqlserver`, `mongodb`, `mongodb+srv`.

La biblioteca no lee `DATABASE_URL_MYSQL`, `DATABASE_URL_POSTGRESQL`, `DATABASE_URL_SQLSERVER` ni `DATABASE_URL_MONGODB`. Solo las usan los esquemas de las pruebas del repositorio.

## Valores por base de datos

Los grupos en paralelo necesitan un pool mayor que uno.

| Base de datos | Tamaño del pool sin parámetro en la URL | Grupo de `createMany` | Grupo de `updateManyById` | Grupo de `deleteByIds` |
|---|---|---|---|---|
| PostgreSQL | 8 | 1500 | 1500 | 1500 |
| MySQL | 8 | 1500 | 1500 | 1500 |
| SQLite | 1 | 500 | 500 | 500 |
| SQL Server | 8 | 1000 | 1000 | 1000 |
| MongoDB | 2 | 1000 | 100 | 1000 |

En MongoDB, `updateManyById` envía transacciones de 100 actualizaciones.
