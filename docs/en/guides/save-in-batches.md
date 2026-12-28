---
title: Save in batches
summary: Create, upsert, update and delete many records, and know what each call reports.
order: 5
---

The examples use the classes of [First use](page:getting-started/first-use).

## Create many

```ts
import { User } from './entities';

const items = [
  { email: 'one@example.com', name: 'One' },
  { email: 'two@example.com', name: 'Two' },
];

const created = await User.createMany(items, { skipDuplicates: true });

if (created !== items.length) {
  console.warn(`Created ${created} of ${items.length}`);
}
```

Always compare the number with what you expected.

- Items that repeat a unique value inside the list are removed. The first one stays.
- A group that fails is logged, and its records are not counted. Inside a [transaction](page:guides/use-transactions), it is thrown.
- On PostgreSQL, colliding records are skipped within the statement.
- On the other databases, a group with a collision is written again one record at a time, and the colliding records are left out. Inside a transaction this needs `skipDuplicates: true`, except on MySQL: without it the collision throws.
- On MongoDB inside a transaction, `skipDuplicates` looks for the stored records before it writes.
- Inside a transaction, pass `skipDuplicates: true` if you expect collisions.

A row that violates a foreign key is not a collision: it is logged, or thrown inside a transaction.

## Upsert many

```ts
import { User } from './entities';

const result = await User.upsertMany([
  { email: 'one@example.com', name: 'Uno' },
  { email: 'three@example.com', name: 'Three' },
]);

console.log(result.counts.created, result.counts.updated, result.counts.unchanged);
console.log(result.items.createdIds);
```

- The model needs a unique field or constraint.
- The same unique value twice in the list writes the last one. The other counts as unchanged.
- The counts and the lists of ids are computed apart. They can differ.
- On PostgreSQL, SQLite and SQL Server the raw statement matches on one constraint of the model: the first `@@unique`, else the first `@unique` field, else a composite `@@id`, else `id`.
- A row that lacks a required field with no default only updates an existing record. If there is none, the call throws.

### Choose how it writes

| `useRawQuery` | How it writes | Use it when |
|---|---|---|
| `true` (default) | One SQL statement for each group, on SQL databases | Speed matters |
| `false` | Prisma `create` and `update`, one record at a time | You need middleware or extensions |

With the raw statement, a key that is not a field of the model throws. Relations are accepted.

```ts
import { User } from './entities';

await User.upsertMany([{ email: 'one@example.com', name: 'One' }], { useRawQuery: false });
```

### Values that raw SQL changes

`upsertMany` with the raw statement and `updateManyById` convert values themselves.

| Value | What happens |
|---|---|
| `NaN`, `Infinity` | Written as `NULL` |

Dates keep their milliseconds, and Prisma date filters match them.

> [!NOTE]
> Before 3.1.4, raw writes dropped the milliseconds of dates, stored them on SQLite in a format that Prisma filters did not match, did not write them in `updateManyById` and doubled backslashes outside MySQL.

### Watch an upsert

```ts
import { User } from './entities';

await User.upsertMany([{ email: 'four@example.com', name: 'Four' }], {
  hooks: {
    before: ({ modelName, totalItems }) => console.log(modelName, totalItems),
    after: ({ result }) => console.log(result.created.count, result.created.items),
  },
});
```

Global hooks in [Configuration](page:reference/configuration) run first, then the hooks of the call. An empty list runs none.

## Update many by id

```ts
import { User } from './entities';

const changed = await User.updateManyById([
  { id: 1, name: 'First' },
  { id: 2, age: 50 },
]);
```

- On SQL databases it writes one statement for each group. It sets `@updatedAt` on the items that change a column and do not carry it.
- Ids can be numbers or text. Items without an `id` are skipped.
- On SQL databases, a key that is not a field of the model throws. Relations are ignored.
- A group that fails is logged, and the result counts the rows that changed. Inside a transaction, it is thrown.
- Field names given to raw batch operations are checked against the model and escaped.

To write one change to all matching records, use `updateByFilter`.

## Delete many

```ts
import { User } from './entities';

const removed = await User.deleteByIds([1001, 1002]);
```

A group that fails is logged and not counted.
