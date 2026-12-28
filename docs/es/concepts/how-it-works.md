---
title: Cómo funciona
summary: Qué es una clase de entidad, dónde viven sus valores, cómo llega una llamada a Prisma y qué operaciones ejecutan su propio SQL.
order: 4
---

## Una entidad es una clase sobre un modelo

Una clase que extiende `BaseEntity` indica un delegado de modelo de Prisma en `static model`. Los métodos estáticos actúan sobre el modelo. Los métodos de instancia (`create`, `update`, `delete`) actúan sobre los valores de un objeto.

Antes de que una llamada llegue a Prisma, la biblioteca prepara los valores:

- Una clave que empieza por `_` pierde el guion bajo. `@Property` guarda el valor de `name` en `_name`.
- Un objeto relacionado con `id` se convierte en un enlace a ese registro.
- Un objeto relacionado sin `id` se convierte en una creación anidada.
- `Json`, `Bytes`, las listas de escalares y los documentos embebidos de MongoDB se pasan tal cual.

## Los resultados son registros

Los métodos de lectura devuelven los registros que devuelve Prisma. `create` y `update` además copian el registro devuelto en la instancia, así que `user.id` queda asignado después de `create`.

## La descripción del modelo

La biblioteca lee la descripción de sus modelos del cliente generado: campos, relaciones y restricciones únicas. Con ella construye filtros, encuentra registros existentes en un upsert y distingue las relaciones de los valores JSON. Guarda esa descripción en memoria.

## Cuándo escribe su propio SQL

La mayoría de las operaciones son llamadas a Prisma. Dos escriben SQL y lo ejecutan con `$executeRawUnsafe` o `$queryRawUnsafe`:

- `upsertMany` en las bases de datos SQL, salvo que indique `useRawQuery: false`.
- `updateManyById` en las bases de datos SQL.

Este SQL no pasa por el middleware ni las extensiones de Prisma Client, y convierte los valores a texto con sus propias reglas. [Guardar por lotes](page:guides/save-in-batches#valores-que-el-sql-directo-cambia) indica qué valores cambian.

## Lotes y paralelismo

Las operaciones por lotes dividen su entrada en grupos. El tamaño depende de la base de datos. Los grupos pueden ejecutarse a la vez cuando el pool de conexiones tiene más de una conexión. SQLite tiene una, así que los ejecuta uno tras otro. Dentro de una transacción, `createMany`, `updateManyById`, `deleteByIds` y el upsert con SQL ejecutan un grupo cada vez.
