---
title: prisma-entity
summary: Una biblioteca de TypeScript que pone clases de entidad sobre Prisma Client, para qué sirve y qué versiones admite.
order: 1
---

`@didactika/prisma-entity` es una biblioteca de TypeScript para desarrolladores de backend que usan Prisma. Se declara una clase para un modelo de Prisma y con ella se crean, actualizan, borran, buscan, paginan, se hace upsert y se procesan registros por lotes.

La biblioteca trabaja sobre su Prisma Client. El esquema, las migraciones y la conexión siguen en Prisma.

## Un ejemplo corto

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

`findByFilter` devuelve registros planos, como Prisma. No devuelve instancias de `User`.

## Versiones admitidas

| | Versiones |
|---|---|
| Node.js | 18.18 o posterior, como exige Prisma 6 |
| `@prisma/client` | 6 |

[Compatibilidad](page:reference/compatibility) enumera las bases de datos y cómo se prueba cada una.

## Por dónde seguir

- [Instalación](page:getting-started/installation) y [Primer uso](page:getting-started/first-use).
- [Cómo funciona](page:concepts/how-it-works) y [Seguridad](page:concepts/security).
- [API](page:reference/api), [Búsqueda](page:reference/search) y [Configuración](page:reference/configuration).
- [Resolución de problemas](page:guides/troubleshooting) cuando algo falla o no cambia nada.
- [Pasar desde 2.x](page:guides/move-from-2x) si ya usa la biblioteca.
