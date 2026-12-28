---
title: Use transactions
summary: Run several entity operations so that all of them are saved or none.
order: 7
---

1. Call `runTransaction` with an `async` function.
2. Use the entities inside it. They join the transaction by themselves.
3. Throw to roll back.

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

`isInTransaction()` and `getActiveTransaction()` tell where you are. A transaction inside another one throws.

## Check the results before you commit

A failed write of `createMany`, `upsertMany` or `updateManyById`, and a failed link of a list, is thrown inside a transaction. Some methods report a failure without throwing, so the transaction can go on and commit.

| Method | On failure |
|---|---|
| `deleteByIds` | Logs and returns a lower number |
| `delete`, `deleteByFilter`, `updateByFilter` | Logs and returns `0` |

Compare the result and throw yourself:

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

## Use your own transaction

With `prisma.$transaction`, pass `{ tx }` to each call. The raw SQL and the links of `createMany`, `upsertMany` and `updateManyById` run on it too.

> [!NOTE]
> Before 3.1.4, the links of lists ran outside the transaction, and so did the raw SQL of the `tx` option.
