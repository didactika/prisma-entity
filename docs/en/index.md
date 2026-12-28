---
title: prisma-entity
summary: A TypeScript library that puts entity classes over Prisma Client, what it is for and which versions it supports.
order: 1
---

`@didactika/prisma-entity` is a TypeScript library for backend developers who use Prisma. You declare a class for a Prisma model and use it to create, update, delete, search, paginate, upsert and process records in batches.

The library works on top of your Prisma Client. Your schema, your migrations and your connection stay in Prisma.

## A short example

```ts
import { PrismaClient, type User as UserRecord } from '@prisma/client';
import { BaseEntity, Property, configurePrisma } from '@didactika/prisma-entity';

const prisma = new PrismaClient();
configurePrisma(prisma);

class User extends BaseEntity<UserRecord> {
  static readonly model = prisma.user;

  @Property() declare email: string;
  @Property() declare name: string;
}

async function main(): Promise<void> {
  await User.upsert({ email: 'ada@example.com', name: 'Ada' });

  const found = await User.findByFilter({}, { search: { field: 'name', like: 'ad' } });
  console.log(found);
}

main();
```

`findByFilter` returns plain records, as Prisma does. It does not return instances of `User`.

## Supported versions

| | Versions |
|---|---|
| Node.js | 18.18 or later, as Prisma 6 requires |
| `@prisma/client` | 6 |

[Compatibility](page:reference/compatibility) lists the databases and how each one is tested.

## Where to go

- [Installation](page:getting-started/installation) and [First use](page:getting-started/first-use).
- [How it works](page:concepts/how-it-works) and [Security](page:concepts/security).
- [API](page:reference/api), [Search](page:reference/search) and [Configuration](page:reference/configuration).
- [Troubleshooting](page:guides/troubleshooting) when something fails or changes nothing.
- [Move from 2.x](page:guides/move-from-2x) if you already use the library.
