---
title: First use
summary: From an empty Prisma schema to the first record created, read, updated and deleted with an entity class.
order: 3
---

This page uses SQLite, so you do not need a database server. The other guides use the same schema and files.

1. Write `prisma/schema.prisma`.

   ```prisma
   generator client {
     provider = "prisma-client-js"
   }

   datasource db {
     provider = "sqlite"
     url      = env("DATABASE_URL")
   }

   model User {
     id        Int      @id @default(autoincrement())
     email     String   @unique
     name      String
     age       Int?
     createdAt DateTime @default(now())
     updatedAt DateTime @updatedAt
     posts     Post[]
   }

   model Post {
     id       Int    @id @default(autoincrement())
     slug     String @unique
     title    String
     authorId Int
     author   User   @relation(fields: [authorId], references: [id])
     tags     Tag[]
   }

   model Tag {
     id    Int    @id @default(autoincrement())
     name  String @unique
     posts Post[]
   }
   ```

2. Create a `.env` file with the connection string.

   ```bash
   DATABASE_URL="file:./dev.db"
   ```

3. Create the database and generate the client.

   ```bash
   npx prisma db push
   ```

4. Create `src/db.ts`. It builds the client and gives it to the library. Do it once, before the first operation.

   ```ts
   import { PrismaClient } from '@prisma/client';
   import { configurePrisma } from '@didactika/prisma-entity';

   export const prisma = new PrismaClient();

   configurePrisma(prisma);
   ```

5. Create `src/entities.ts` with one class for each model.

   ```ts
   import { BaseEntity, Property } from '@didactika/prisma-entity';
   import type { Post as PostRecord, Tag as TagRecord, User as UserRecord } from '@prisma/client';
   import { prisma } from './db';

   export class User extends BaseEntity<UserRecord> {
     static readonly model = prisma.user;

     @Property() declare email: string;
     @Property() declare name: string;
     @Property() declare age: number | null;
   }

   export type PostData = PostRecord & {
     author?: { id: number } | { email: string; name: string };
     tags?: { id: number }[];
   };

   export class Post extends BaseEntity<PostData> {
     static readonly model = prisma.post;

     @Property() declare slug: string;
     @Property() declare title: string;
     @Property() declare authorId: number;
     @Property() declare author: PostData['author'];
     @Property() declare tags: PostData['tags'];
   }

   export class Tag extends BaseEntity<TagRecord> {
     static readonly model = prisma.tag;

     @Property() declare name: string;
   }
   ```

6. Create `src/main.ts` and run it with your TypeScript setup.

   ```ts
   import { prisma } from './db';
   import { User } from './entities';

   async function main(): Promise<void> {
     const user = new User({ email: 'grace@example.com', name: 'Grace' });
     const record = await user.create();

     console.log(await User.findByFilter({ email: 'grace@example.com' }, { onlyOne: true }));

     await new User({ id: record.id, name: 'Grace Hopper' }).update();
     await user.delete();

     await prisma.$disconnect();
   }

   main();
   ```

   The program prints the record that it created, with its `id`, `createdAt` and `updatedAt`.

The fragments in the guides go inside an `async` function like `main`.

## Next

[Define an entity](page:guides/define-an-entity).
