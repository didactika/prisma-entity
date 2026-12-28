---
title: Compatibilidad
summary: Versiones admitidas de Node.js y Prisma, bases de datos y cómo se prueban, y versiones mayores.
order: 5
---

## Entorno de ejecución

| | Versiones |
|---|---|
| Node.js | 18.18 o posterior, como exige Prisma 6. Las pruebas se ejecutan en Node.js 20 |
| `@prisma/client` | `>=6.0.0 <7.0.0` |
| Formatos de módulo | CommonJS y módulos ES |

## Bases de datos

| Base de datos | Se prueba en cada pull request |
|---|---|
| SQLite | Sí |
| MySQL 8.0 | Sí |
| PostgreSQL 15 | Sí |
| MongoDB 7 | Sí |
| SQL Server | No. El código tiene una ruta para ella |

Diferencias según la base de datos:

- PostgreSQL y MySQL omiten los choques de `createMany` en la propia sentencia. SQLite, SQL Server y MongoDB vuelven a escribir el grupo registro a registro.
- En MySQL, `createMany` con `skipDuplicates` también oculta las violaciones de clave foránea.
- En SQLite, una lista `notIn` de 1 000 a 10 000 valores puede superar los parámetros de una consulta.
- `upsertMany` escribe SQL directo en las bases de datos SQL. En MongoDB usa llamadas a Prisma y no escribe los enlaces de las relaciones de lista.
- El filtrado JSON depende de la base de datos. Consulte [Búsqueda](page:reference/search#columnas-json-y-documentos-embebidos).
- MongoDB necesita un replica set para las transacciones, como exige Prisma.

## Versiones de la biblioteca

| Versión | Estado |
|---|---|
| 3.x | Actual |
| 2.x | Solo mantenimiento |
| 1.x y anteriores | Sin soporte |

[Pasar desde 2.x](page:guides/move-from-2x) enumera lo que cambia. El [changelog](https://github.com/didactika/prisma-entity/blob/v3.x/CHANGELOG.md) recoge todas las versiones.
