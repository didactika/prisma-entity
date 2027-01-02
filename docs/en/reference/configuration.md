---
title: Configuration
summary: The options of configurePrisma, the environment variables and the defaults that depend on the database.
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

The configuration is global. A later call changes only the options that it names.

## Options

| Option | Type | Default | Meaning |
|---|---|---|---|
| `maxConcurrency` | Positive integer | The pool size | Operations at the same time |
| `enableParallel` | `boolean` | `true` | `false` turns parallel groups off, except in the raw upsert |
| `maxQueriesPerSecond` | Positive number | `100` | Rate of the operations that run in parallel |
| `upsertManyUseRawQuery` | `boolean` | `true` | Default of `useRawQuery` in `upsertMany` |
| `upsertManyHooks` | `{ before?, after? }` | None | Run around every `upsertMany` |
| `caseInsensitiveSearch` | `boolean` | `true` | [Letter case](page:reference/search#letter-case) in text operators |
| `mongodb` | `{ nullMatchesMissing?: boolean }` | `{ nullMatchesMissing: false }` | On MongoDB, `null` conditions [also match missing fields](page:reference/search#operators). Planned to be `true` by default in 4.0 |

## Environment variables

| Variable | Read for |
|---|---|
| `DATABASE_URL` | The pool size, from `connection_limit`, `pool_size` or `maxPoolSize`. The database type, from its protocol, only when the client does not say it |

The library takes the database type from the Prisma client. It reads that variable name only: if your schema uses another one and you set pool parameters, set `DATABASE_URL` too, with the same value. Known protocols: `postgresql`, `postgres`, `mysql`, `file`, `sqlite`, `sqlserver`, `mongodb`, `mongodb+srv`.

The library does not read `DATABASE_URL_MYSQL`, `DATABASE_URL_POSTGRESQL`, `DATABASE_URL_SQLSERVER` or `DATABASE_URL_MONGODB`. Only the schemas of the repository tests use them.

## Defaults by database

Parallel groups need a pool larger than one.

| Database | Pool size without a URL parameter | `createMany` group | `updateManyById` group | `deleteByIds` group |
|---|---|---|---|---|
| PostgreSQL | 8 | 1500 | 1500 | 1500 |
| MySQL | 8 | 1500 | 1500 | 1500 |
| SQLite | 1 | 500 | 500 | 500 |
| SQL Server | 8 | 1000 | 1000 | 1000 |
| MongoDB | 2 | 1000 | 100 | 1000 |

On MongoDB, `updateManyById` sends transactions of 100 updates.
