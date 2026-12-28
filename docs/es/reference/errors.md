---
title: Errores
summary: Qué lanza la biblioteca, qué solo registra y qué hacer.
order: 4
---

La biblioteca lanza objetos `Error` sin más. No tiene códigos de error. Los errores de la base de datos son errores de Prisma y pasan sin cambios.

## Lanzados por la biblioteca

| El mensaje empieza por | Cuándo | Qué hacer |
|---|---|---|
| `Prisma instance not configured` | Falta `configurePrisma` | Llámela primero |
| `Prisma client instance is required` | `configurePrisma` no recibió cliente | Pase el cliente |
| `maxConcurrency must be a positive integer` | Opción incorrecta | Corrija el valor |
| `maxQueriesPerSecond must be a positive number` | Opción incorrecta | Corrija el valor |
| `upsertManyUseRawQuery must be a boolean` | Opción incorrecta | Corrija el valor |
| `Model is not defined in the BaseEntity class` | Falta `static model` | Asígnelo |
| `Cannot create: no data provided` | Instancia vacía | Pase valores |
| `Cannot update: Missing primary key (id)` | Falta `id` | Páselo |
| `Cannot delete: Missing primary key (id)` | Falta `id` | Páselo |
| `No unique constraints found for model` | Upsert sin nada con que comparar | Añada un campo único |
| `Raw upsert cannot process` | A filas nuevas les faltan campos obligatorios | Páselos |
| `Nested transactions are not supported` | `runTransaction` dentro de otra | Use la exterior |
| `Unknown field` | `updateManyById` o un `upsertMany` con SQL directo recibieron una clave que no es un campo del modelo, en bases de datos SQL | Quite la clave |
| `Invalid filter value for` | `deleteByFilter` o `updateByFilter` recibieron un valor de filtro que no se puede aplicar | Pase un valor o quite la clave |
| `Invalid search condition` | Lo mismo, con una condición de búsqueda | Corrija o quite la condición |
| `matches every value` | Un `like`, `startsWith` o `endsWith` vacío en una de esas escrituras | Pase un valor o quite la condición |
| `Failed to create links in` | Dentro de una transacción, no se creó una fila de un modelo de unión | Compruebe que existen los dos registros |

## Registrados, no lanzados

Van a `console.error` y la llamada devuelve un resultado.

| Método | Devuelve |
|---|---|
| `delete` | `0` |
| `deleteByFilter`, `updateByFilter`, cuando la base de datos rechaza la sentencia | `0` |
| `deleteByIds` | El número de lo que sí se hizo |
| `createMany`, `updateManyById`, fuera de una transacción | El número de lo que sí se hizo |
| Enlaces de relaciones de lista en `createMany`, `upsertMany` y `update`, fuera de una transacción | La llamada termina bien sin ellos |
| `upsertMany`, cuando unos grupos fallan y otros no, fuera de una transacción | Contadores de los grupos que se ejecutaron |

Dentro de una [transacción](page:guides/use-transactions), los fallos de las tres últimas filas se lanzan.

Un `findByFilter` o un `countByFilter` que falla lanza un error.
