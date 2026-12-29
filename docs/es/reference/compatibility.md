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
| SQL Server 2022 | Sí |

Diferencias según la base de datos:

- PostgreSQL omite los choques de `createMany` en la propia sentencia. Las demás bases de datos vuelven a escribir el grupo registro a registro.
- SQLite admite en una consulta menos parámetros de los que necesita un `notIn` largo. Consulte [Listas largas](page:reference/search#listas-largas).
- El conector de SQL Server de Prisma 6 no tiene enumerados, ni listas de escalares, ni el tipo `Json`, así que nada de eso se prueba en él.
- SQL Server admite 2 100 parámetros en una consulta. Consulte [Listas largas](page:reference/search#listas-largas).
- SQL Server rechaza los esquemas con más de un camino de cascada hasta una tabla. Prisma pide `NoAction` en una de las relaciones.
- En SQL Server, `upsertMany` no envía el valor de un id `autoincrement()` al insertar un registro. Lo genera la base de datos.
- `upsertMany` escribe SQL directo en las bases de datos SQL. En MongoDB usa llamadas a Prisma.
- El filtrado JSON depende de la base de datos. Consulte [Búsqueda](page:reference/search#columnas-json-y-documentos-embebidos).
- MongoDB necesita un replica set para las transacciones, como exige Prisma.

## Versiones de la biblioteca

| Versión | Estado |
|---|---|
| 3.x | Actual |
| 2.x | Solo mantenimiento |
| 1.x y anteriores | Sin soporte |

[Pasar desde 2.x](page:guides/move-from-2x) enumera lo que cambia. El [changelog](https://github.com/didactika/prisma-entity/blob/v3.x/CHANGELOG.md) recoge todas las versiones.
