---
title: Leer registros
summary: Buscar, contar, ordenar, paginar e incluir relaciones.
order: 2
---

Los ejemplos usan las clases de [Primer uso](page:getting-started/first-use).

## Buscar por igualdad

El primer argumento es un filtro. Deben cumplirse todos sus valores.

```ts
import { Post, User } from './entities';

const adults = await User.findByFilter({ age: 36 });
const withoutAge = await User.findByFilter({ age: null });
const byAuthor = await Post.findByFilter({ author: { id: 1 } });
```

- Un valor compara por igualdad. `null` significa `IS NULL`. En MongoDB solo coincide con un campo que el documento no tiene si se activa `mongodb.nullMatchesMissing`. Consulte [Operadores](page:reference/search#operadores).
- Un objeto anidado filtra por una relación.
- Una lista filtra una lista de escalares: la columna debe contener todos los valores.
- En una lectura, `''`, `undefined` y `[]` se ignoran. Un filtro vacío coincide con todos los registros. Consulte [Seguridad](page:concepts/security#filtros-que-coinciden-con-todo).

Para otras condiciones, use [una búsqueda](page:guides/search-records).

## Obtener un registro

```ts
import { User } from './entities';

const first = await User.findByFilter({ email: 'ada@example.com' }, { onlyOne: true });
```

El resultado es el registro, o `null`.

## Ordenar y paginar

Pase los cuatro valores de `pagination`. `skip` y `take` van a la base de datos. `page` y `pageSize` vuelven en la respuesta.

```ts
import type { FindByFilterOptions } from '@didactika/prisma-entity';
import type { User as UserRecord } from '@prisma/client';
import { User } from './entities';

const page = 1;
const pageSize = 20;

const result = (await User.findByFilter(
  {},
  {
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    pagination: { page, pageSize, skip: (page - 1) * pageSize, take: pageSize },
  },
)) as FindByFilterOptions.PaginatedResponse<UserRecord>;

console.log(result.total, result.data.length);
```

La respuesta es `{ total, page, pageSize, data }`. El tipo de retorno de `findByFilter` abarca todas las formas, así que usted indica la que pidió.

> [!IMPORTANT]
> Cuando el filtro está vacío y la raíz de la búsqueda es `or`, la biblioteca lee todos los registros que coinciden y después ordena y corta la página en memoria. Lo mismo ocurre con una sola condición que tenga `orNull`. En ese caso la ordenación solo funciona con campos del propio registro, no con relaciones.

## Contar

```ts
import { User } from './entities';

const total = await User.countByFilter({ age: 36 });
```

`countByFilter` recibe un filtro, no una búsqueda.

## Incluir relaciones

Nombre cada relación y, dentro de ella, las relaciones de ese registro. `'*'` incluye todas las relaciones directas.

```ts
import { Post, User } from './entities';

const posts = await Post.findByFilter({}, { relationsToInclude: [{ author: [] }, { tags: [] }] });
const everything = await Post.findByFilter({}, { relationsToInclude: '*' });
const deep = await User.findByFilter({}, { relationsToInclude: [{ posts: [{ tags: [] }] }] });
```

Los nombres que no son relaciones se ignoran. La biblioteca construye hasta cuatro niveles de relaciones anidadas.
