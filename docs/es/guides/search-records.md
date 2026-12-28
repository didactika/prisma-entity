---
title: Buscar registros
summary: Combine condiciones con and, or y not, siga relaciones y compare textos y rangos.
order: 3
---

Una búsqueda es un árbol de objetos planos. Pásela en `options.search`. Se combina con el filtro mediante AND.

## Escribir condiciones

Una condición tiene un `field` y un operador.

```ts
import { User } from './entities';

const found = await User.findByFilter(
  {},
  {
    search: {
      and: [
        { field: 'name', like: 'a' },
        { or: [{ field: 'age', gte: 18 }, { field: 'age', isNull: true }] },
        { not: { field: 'email', endsWith: '@test.invalid' } },
      ],
    },
  },
);
```

Un array en la raíz significa AND:

```ts
import { User } from './entities';

const found = await User.findByFilter({}, {
  search: [
    { field: 'createdAt', between: [new Date('2026-01-01'), new Date('2030-01-01')] },
    { field: 'age', lte: 40, orNull: true },
  ],
});
```

## Aplicar una condición a varios campos

```ts
import { anyOf } from '@didactika/prisma-entity';
import { User } from './entities';

const found = await User.findByFilter({}, { search: anyOf(['name', 'email'], { like: 'ada' }) });
```

`allOf` hace lo mismo con AND.

## Seguir relaciones

Use puntos. En una relación con muchos registros, `relation` indica cuántos deben coincidir: `some` (por defecto), `every` o `none`.

```ts
import { User } from './entities';

const authors = await User.findByFilter({}, { search: { field: 'posts.title', like: 'prisma' } });
const others = await User.findByFilter({}, {
  search: { field: 'posts.tags.name', equals: 'draft', relation: 'none' },
});
```

## Construir una búsqueda desde los campos de un formulario

```ts
import { SearchUtils } from '@didactika/prisma-entity';
import { User } from './entities';

const form = { name: 'Ada', email: '' };

const found = await User.findByFilter({}, {
  search: { or: SearchUtils.conditionsFrom(form, 'like') },
});
```

Los campos vacíos o que no son texto se omiten.

En una lectura, una condición con un valor vacío no añade nada. Si no queda ninguna condición, la búsqueda no añade nada y solo se aplica el filtro. `deleteByFilter` y `updateByFilter` [no descartan condiciones](page:reference/search#operadores).

[Búsqueda](page:reference/search) enumera todos los operadores, las reglas de mayúsculas y las rutas JSON.
