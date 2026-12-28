---
title: Primer uso
summary: De un esquema de Prisma vacío al primer registro creado, leído, actualizado y borrado con una clase de entidad.
order: 3
---

Esta página usa SQLite, así que no necesita un servidor de base de datos. Las demás guías usan el mismo esquema y los mismos archivos.

1. Escriba `prisma/schema.prisma`.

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

2. Cree un archivo `.env` con la cadena de conexión.

   ```bash
   DATABASE_URL="file:./dev.db"
   ```

3. Cree la base de datos y genere el cliente.

   ```bash
   npx prisma db push
   ```

4. Cree `src/db.ts`. Construye el cliente y se lo entrega a la biblioteca. Hágalo una vez, antes de la primera operación.

   ```ts
   import { PrismaClient } from '@prisma/client';
   import { configurePrisma } from '@didactika/prisma-entity';

   export const prisma = new PrismaClient();

   configurePrisma(prisma);
   ```

5. Cree `src/entities.ts` con una clase por cada modelo.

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

6. Cree `src/main.ts` y ejecútelo con su entorno de TypeScript.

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

   El programa imprime el registro que ha creado, con su `id`, `createdAt` y `updatedAt`.

Los fragmentos de las guías van dentro de una función `async` como `main`.

## Siguiente

[Definir una entidad](page:guides/define-an-entity).
