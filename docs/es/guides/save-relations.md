---
title: Guardar relaciones
summary: Enlace registros relacionados al crear, actualizar, hacer upsert o trabajar por lotes.
order: 6
---

Los ejemplos usan las clases de [Primer uso](page:getting-started/first-use).

## Enlazar o crear al crear un registro

```ts
import { Post, Tag } from './entities';

const tag = await new Tag({ name: 'prisma' }).create();

await new Post({ slug: 'first', title: 'First', author: { email: 'mary@example.com', name: 'Mary' } }).create();
await new Post({ slug: 'second', title: 'Second', author: { id: 1 }, tags: [{ id: tag.id as number }] }).create();
```

| Lo que pasa | Lo que se escribe |
|---|---|
| `author: { id }` | Un enlace a ese registro |
| `author: { email, name }` | Un registro nuevo, enlazado |
| `tags: [{ id }]` | Enlaces a esos registros |

En una lista, si al menos uno tiene `id`, solo se enlazan los elementos que lo tienen.

## Cambiar un enlace

```ts
import { Post } from './entities';

const post = await new Post({ slug: 'third', title: 'Third', authorId: 1 }).create();

await new Post({ id: post.id, author: { id: 2 } }).update();
```

`update` convierte `author: { id }` en `authorId`. Ignora `tags` y otras listas, y los objetos relacionados nuevos.

## Añadir enlaces a un registro existente

`upsert` conecta los elementos de una lista.

```ts
import { Post } from './entities';

await Post.upsert({ slug: 'third', title: 'Third', authorId: 2, tags: [{ id: 1 }] });
```

En una instancia, `update` hace lo mismo con `handleRelations: true`. Enlaza las relaciones de lista como los métodos por lotes, modelos de unión incluidos.

```ts
import { Post } from './entities';

await new Post({ id: 3, tags: [{ id: 1 }] }).update({ handleRelations: true });
```

Solo añade enlaces. No quita ninguno.

## Enlazar por lotes

```ts
import { Post } from './entities';

await Post.createMany([{ slug: 'fourth', title: 'Fourth', authorId: 1, tags: [{ id: 1 }] }]);
await Post.upsertMany([{ slug: 'fifth', title: 'Fifth', authorId: 1, tags: [{ id: 1 }] }]);
```

- La biblioteca escribe primero los registros y después los enlaces. Un enlace que falla se registra. Dentro de una [transacción](page:guides/use-transactions), el error se lanza.
- Encuentra cada registro escrito por sus campos únicos. Los elementos sin ellos no reciben enlaces.
- `handleRelations: false` lo desactiva.

## Modelos de unión

La biblioteca trata una relación de lista como una tabla de unión cuando el id o una clave única del modelo relacionado está formada por claves foráneas, tanto de la relación de vuelta hacia su modelo como de otra. En los métodos por lotes se pasan entonces los identificadores de los registros del otro extremo, y ella crea las filas de unión.

Cualquier otro modelo relacionado se enlaza tal cual, como un `Book` con un `author` y un `publisher`. Antes de la 3.1.4, un modelo con dos relaciones simples se tomaba por una tabla de unión.

`create` sobre un solo registro no construye filas de unión. Créelas con Prisma o con la entidad del modelo de unión.
