---
title: Save relations
summary: Link related records when you create, update, upsert or work in batches.
order: 6
---

The examples use the classes of [First use](page:getting-started/first-use).

## Link or create while you create one record

```ts
import { Post, Tag } from './entities';

const tag = await new Tag({ name: 'prisma' }).create();

await new Post({ slug: 'first', title: 'First', author: { email: 'mary@example.com', name: 'Mary' } }).create();
await new Post({ slug: 'second', title: 'Second', author: { id: 1 }, tags: [{ id: tag.id as number }] }).create();
```

| You pass | What is written |
|---|---|
| `author: { id }` | A link to that record |
| `author: { email, name }` | A new record, linked |
| `tags: [{ id }]` | Links to those records |

In a list, only the items with an `id` are linked when at least one has it.

## Change a link

```ts
import { Post } from './entities';

const post = await new Post({ slug: 'third', title: 'Third', authorId: 1 }).create();

await new Post({ id: post.id, author: { id: 2 } }).update();
```

`update` turns `author: { id }` into `authorId`. It ignores new related objects, and `tags` and other lists unless you [ask for them](#add-links-to-an-existing-record).

## Add links to an existing record

`upsert` connects the items of a list.

```ts
import { Post } from './entities';

await Post.upsert({ slug: 'third', title: 'Third', authorId: 2, tags: [{ id: 1 }] });
```

On an instance, `update` does the same with `handleRelations: true`. It links the list relations as the batch methods do, join models included.

```ts
import { Post } from './entities';

await new Post({ id: 3, tags: [{ id: 1 }] }).update({ handleRelations: true });
```

It only adds links. It does not remove any.

## Link in batches

```ts
import { Post } from './entities';

await Post.createMany([{ slug: 'fourth', title: 'Fourth', authorId: 1, tags: [{ id: 1 }] }]);
await Post.upsertMany([{ slug: 'fifth', title: 'Fifth', authorId: 1, tags: [{ id: 1 }] }]);
```

- The library writes the records first and the links after. A link that fails is logged. Inside a [transaction](page:guides/use-transactions), it is thrown.
- It finds each written record by its unique fields. Items without them get no links.
- `handleRelations: false` turns this off.

## Join models

The library treats a list relation as a join table when the id or a unique key of the related model is made of foreign keys, both of the relation back to your model and of another one. In the batch methods you then pass the ids of the records at the other end, and it creates the join rows.

Any other related model is linked as it is, such as a `Book` with an `author` and a `publisher`. Before 3.1.4, a model with two single relations was taken for a join table.

`create` on a single record does not build join rows. Create them with Prisma or with the entity of the join model.
