---
title: Pasar desde 2.x
summary: Qué cambia al pasar de 2.x a 3.x, sobre todo el contrato de búsqueda.
order: 8
---

1. Cambie el paquete. 3.x se publica como `@didactika/prisma-entity`. Consulte [Instalación](page:getting-started/installation#actualizar).
2. Reescriba cada búsqueda.
3. Sustituya cada lista de filtros.
4. Decida cómo quiere que la búsqueda de texto trate las mayúsculas.
5. Compile. TypeScript señala los nombres que ya no existen.

## Búsquedas

`options.search` es ahora un árbol. `stringSearch`, `rangeSearch`, `listSearch` y `grouping` han desaparecido, y nada los traduce.

| 2.x | 3.x |
|---|---|
| `mode: 'LIKE'`, `'EXACT'`, `'STARTS_WITH'`, `'ENDS_WITH'` | `like`, `equals`, `startsWith`, `endsWith` |
| `rangeSearch: [{ keys, min, max }]` | `{ field, between: [min, max] }` |
| `includeNull: true` | `orNull: true` |
| `listSearch` con `IN`, `NOT_IN`, `HAS_SOME`, `HAS_EVERY` | `in`, `notIn`, `hasSome`, `hasEvery` |
| Entrada con `grouping: 'and'` | Una condición dentro del array raíz |
| Entrada con `grouping: 'or'` sobre varias claves | `anyOf([...], { ... })` |
| `group: 'x'` | Su propio nodo `or` |
| `SearchUtils.getCustomSearchOptionsForAll(obj, mode)` | `SearchUtils.conditionsFrom(obj, operator)` |

```ts
import { anyOf, type Search } from '@didactika/prisma-entity';

const search: Search.Input = [
  anyOf(['name', 'email'], { like: 'john' }),
  { field: 'age', gte: 18 },
];
```

`SearchBuilder` y `ConditionUtils.string`, `range` y `list` también han desaparecido.

## Filtros

`filter` es un solo objeto. Una lista de filtros con `filterGrouping: 'or'` pasa a ser una búsqueda:

```ts
import { User } from './entities';

const found = await User.findByFilter({}, {
  search: { or: [{ field: 'age', equals: 20 }, { field: 'age', equals: 30 }] },
});
```

## Mayúsculas

`like`, `startsWith` y `endsWith` ignoran ahora las mayúsculas por defecto. En PostgreSQL y MongoDB pueden devolver más registros que antes. Para conservar el comportamiento anterior:

```ts
import { configurePrisma } from '@didactika/prisma-entity';
import { prisma } from './db';

configurePrisma(prisma, { caseInsensitiveSearch: false });
```

## Seguir en 2.x por ahora

2.x solo recibe correcciones de mantenimiento, sin funciones nuevas.
