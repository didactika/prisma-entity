---
title: Búsqueda
summary: Nodos, operadores, modificadores, mayúsculas y rutas JSON de un árbol de búsqueda.
order: 2
---

## Nodos

| Nodo | Coincide cuando |
|---|---|
| `{ and: [...] }` | Coinciden todos los hijos |
| `{ or: [...] }` | Coincide al menos un hijo |
| `{ not: node }` | El hijo no coincide |
| `{ field, operator }` | Se cumple la condición |

Un array en la raíz es `and`. En una lectura, los nodos que quedan vacíos se quitan.

## Operadores

Uno por condición. Solo `gte` y `lte` pueden ir juntos.

| Operador | Valor | Coincide |
|---|---|---|
| `equals` | Cualquiera | Valor igual. `null` significa `IS NULL` |
| `like` | Texto | Contiene el texto |
| `startsWith`, `endsWith` | Texto | Empieza o termina por el texto |
| `in`, `notIn` | Lista | Es, o no es, uno de los valores |
| `hasSome`, `hasEvery` | Lista | Una lista de escalares contiene alguno o todos |
| `gte`, `lte` | Número, fecha o texto | Comparación de orden |
| `between` | `[min, max]` | Ambos extremos incluidos |
| `isNull` | `true` | `IS NULL` |

En un campo que admite nulos, las comparaciones de orden excluyen las filas `null` salvo que indique `orNull`.

En una lectura, un valor `''`, `undefined` o `[]` elimina la condición.

`deleteByFilter` y `updateByFilter` no eliminan nada. `''`, `0` y `false` son valores. Un `like`, `startsWith` o `endsWith` vacío, con el que coincide cualquier valor, un valor `undefined` o vacío, un `null` fuera de `equals`, un grupo vacío o una condición que no se puede aplicar lanzan un error.

## Modificadores

| Modificador | Por defecto | Significado |
|---|---|---|
| `relation` | `'some'` | Para relaciones con muchos registros: `some`, `every`, `none` |
| `orNull` | `false` | Coincidir también con `null` |
| `insensitive` | Véase abajo | Ignorar las mayúsculas en esta condición |

Una relación con un solo registro se sigue tal cual. `every` es verdadero cuando no hay registros relacionados.

## Mayúsculas

`like`, `startsWith` y `endsWith` ignoran las mayúsculas salvo que lo desactive.

| Base de datos | Cómo |
|---|---|
| PostgreSQL, MongoDB | La biblioteca pide a Prisma `mode: 'insensitive'`. `insensitive: false` distingue mayúsculas |
| SQLite | La base de datos ignora las mayúsculas en letras ASCII. `insensitive: false` no tiene efecto |
| MySQL | Lo decide la intercalación de la columna. `insensitive: false` no tiene efecto |

`equals` es exacto salvo que indique `insensitive: true`, y solo PostgreSQL y MongoDB lo aplican.

## Columnas JSON y documentos embebidos

Una ruta que entra en un campo `Json` filtra dentro del valor. Una parte numérica es un índice de array.

```ts
import type { Search } from '@didactika/prisma-entity';

const inside: Search.Input = [
  { field: 'metadata.color', equals: 'red' },
  { field: 'metadata.dimensions.width', gte: 10 },
  { field: 'metadata.tags.0', equals: 'sale' },
  { field: 'metadata.tags', hasEvery: ['sale'] },
];
```

| Base de datos | Operadores en una ruta JSON |
|---|---|
| PostgreSQL | `equals`, `like`, `startsWith`, `endsWith`, `gte`, `lte`, `between`, `hasEvery` |
| MySQL | `equals` |
| SQLite | Ninguno: la consulta lanza un error |

`in`, `notIn`, `hasSome` e `isNull` eliminan la condición en una ruta JSON. En `deleteByFilter` y `updateByFilter` lanzan un error.

En MongoDB, una ruta hacia un documento embebido funciona como una ruta hacia una relación.

## Listas largas

En `findByFilter`, una lista `in` o `notIn` con más de 10 000 valores se divide en varias consultas y se combinan sus resultados. Una lista negada se divide antes en SQLite, por encima de 900 valores, y en SQL Server, por encima de 2 000. `orderBy`, `pagination` y `onlyOne` se aplican entonces en memoria, así que la ordenación solo funciona con campos del propio registro. Solo se divide la primera lista así.

A través de una relación con muchos registros, una lista no se divide cuando eso cambiaría su sentido: `notIn` con `some` o `none`, e `in` con `every`. La consulta llega entonces a la base de datos tal cual.

En SQLite, una lista `notIn` de 1 000 valores o más que no se divide supera los parámetros que admite una consulta, como en `deleteByFilter` y `updateByFilter`.

Antes de la 3.1.4, un `notIn` largo devolvía filas erróneas y una búsqueda dividida ignoraba la paginación.
