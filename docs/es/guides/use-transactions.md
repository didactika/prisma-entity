---
title: Usar transacciones
summary: Ejecute varias operaciones de entidades de modo que se guarden todas o ninguna.
order: 7
---

1. Llame a `runTransaction` con una función `async`.
2. Use las entidades dentro de ella. Se unen solas a la transacción.
3. Lance un error para deshacer los cambios.

```ts
import { runTransaction } from '@didactika/prisma-entity';
import { Post, User } from './entities';

await runTransaction(
  async () => {
    const author = new User({ email: 'tx@example.com', name: 'Tx' });
    await author.create();
    await new Post({ slug: 'tx', title: 'Tx', authorId: author.id as number }).create();
  },
  { maxWait: 2000, timeout: 10000 },
);
```

`isInTransaction()` y `getActiveTransaction()` indican dónde está. Una transacción dentro de otra lanza un error.

## Comprobar los resultados antes de confirmar

Dentro de una transacción, una escritura fallida de `createMany`, `upsertMany` o `updateManyById`, y un enlace de lista fallido, lanzan un error. Algunos métodos informan de un fallo sin lanzarlo, así que la transacción puede seguir y confirmarse.

| Método | Si falla |
|---|---|
| `deleteByIds` | Registra el error y devuelve un número menor |
| `delete`, `deleteByFilter`, `updateByFilter` | Registra el error y devuelve `0` |

Compare el resultado y lance usted el error:

```ts
import { runTransaction } from '@didactika/prisma-entity';
import { User } from './entities';

const ids = [1001, 1002];

await runTransaction(async () => {
  const removed = await User.deleteByIds(ids);

  if (removed !== ids.length) {
    throw new Error('Not every user was deleted');
  }
});
```

## Usar su propia transacción

Con `prisma.$transaction`, pase `{ tx }` a cada llamada. El SQL directo y los enlaces de `createMany`, `upsertMany` y `updateManyById` también se ejecutan en ella.

> [!NOTE]
> Antes de la 3.1.4, los enlaces de listas se ejecutaban fuera de la transacción, igual que el SQL directo de la opción `tx`.
