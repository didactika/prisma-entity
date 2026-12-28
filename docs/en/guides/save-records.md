---
title: Save one record
summary: Create, update, upsert and delete a single record.
order: 4
---

The examples use the classes of [First use](page:getting-started/first-use).

## Create

```ts
import { User } from './entities';

const user = new User({ email: 'linus@example.com', name: 'Linus' });
const record = await user.create();

console.log(record.id, user.id);
```

`create` throws the Prisma error when the write fails.

## Update

Build an instance with the `id` and the fields to change. Then call `update`.

```ts
import { User } from './entities';

const record = await new User({ email: 'barbara@example.com', name: 'Barbara' }).create();

await new User({ id: record.id, name: 'Barbara Liskov' }).update();
```

`update` writes every field that the instance carries. An `@updatedAt` value equal to the stored one is left out, so Prisma writes the current time. To check it, `update` reads the record first when the instance carries that field.

`update` writes scalar fields and links a single related record. It ignores lists of related records unless you pass `handleRelations: true`. See [Save relations](page:guides/save-relations).

`createdAt` is never written by `update`.

## Upsert

`upsert` looks for a record with the same unique fields. It creates it, updates it, or returns it unchanged.

```ts
import { User } from './entities';

await User.upsert({ email: 'ada@example.com', name: 'Ada' });
await User.upsert({ email: 'ada@example.com', name: 'Ada Lovelace' });
```

- The model needs a unique field or constraint. Without one, only `id` can match.
- Before it compares, it trims text and treats `''` as `null`. A change of that kind alone is not written.
- It reads and then writes. Two processes can both decide to create, and one of them then fails.

## Delete

```ts
import { User } from './entities';

const user = new User({ email: 'temp@example.com', name: 'Temp' });
await user.create();

const deleted = await user.delete();

if (deleted === 0) {
  throw new Error('The user was not deleted');
}
```

> [!IMPORTANT]
> `delete` does not throw when the database rejects it, for example by a foreign key or a missing record. It logs the error and returns `0`.

## Delete or change what matches

```ts
import { User } from './entities';

await User.updateByFilter({ age: null }, { age: 30 }, { search: { field: 'name', like: 'temp' } });
await User.deleteByFilter({ email: 'temp@example.com' });
```

Both return the number of records. When the database rejects the statement, they log the error and return `0`. When part of `filter` or `search` cannot be applied, such as an `undefined` value, they throw before writing.

> [!CAUTION]
> An empty filter with no search matches every record.
