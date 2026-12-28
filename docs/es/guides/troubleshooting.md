---
title: Resolución de problemas
summary: Síntomas, su causa y qué hacer.
order: 9
---

## `Prisma instance not configured`

Causa: una operación se ejecutó antes de `configurePrisma`.

Solución: llámela en el módulo que crea el cliente e importe ese módulo desde sus entidades.

## Un valor pasado al constructor es `undefined`

Causa: la propiedad es un campo de clase sin `declare`.

Solución: declárela como en [Definir una entidad](page:guides/define-an-entity#por-qué-importa-declare).

## Una lectura devuelve todo, o una escritura cambia demasiado

Causa: las lecturas quitan los valores vacíos de los filtros y las búsquedas. Una escritura actúa sobre todas las filas con un filtro vacío y sin búsqueda, y `like: ''` coincide con todos los valores que no son `null`.

Solución: compruebe los valores antes de la llamada. Consulte [Seguridad](page:concepts/security#filtros-que-coinciden-con-todo).

## `Invalid filter value for` o `Invalid search condition`

Causa: `deleteByFilter` o `updateByFilter` recibieron un valor que quedaría fuera de la consulta, como `undefined` o una lista vacía.

Solución: pase un valor o quite la condición de la llamada.

## `Unknown field`

Causa: un objeto que se pasa a `updateManyById` o `upsertMany` tiene una clave que no es un campo del modelo.

Solución: construya el objeto a partir de los campos del modelo.

## `createMany` devuelve menos de lo esperado

Causa: se quitaron elementos repetidos, hubo choques con registros guardados o falló un grupo. Lea el registro.

Solución: consulte [Crear muchos](page:guides/save-in-batches#crear-muchos).

## `update` deja `updatedAt` como estaba

Causa: la instancia lleva el `updatedAt` anterior.

Solución: pase solo `id` y los campos que cambian.

## `update` no cambia una relación de lista

Causa: `update` ignora las listas de registros relacionados.

Solución: consulte [Guardar relaciones](page:guides/save-relations#añadir-enlaces-a-un-registro-existente).

## En SQLite, un filtro de fechas no encuentra filas

Causa: una versión anterior a la 3.1.4 guardó la fecha en un formato que los filtros de Prisma no encuentran.

Solución: actualice la biblioteca y vuelva a escribir las fechas afectadas.

## `Could not detect database provider, defaulting to sqlite`

Causa: el cliente no indica qué base de datos usa, y `DATABASE_URL` no está definida o no empieza por un protocolo conocido.

Solución: asigne a `DATABASE_URL` la cadena de conexión de la base de datos que usa el cliente. En caso contrario, el SQL directo se escribe para SQLite. Antes de la 3.1.4, la biblioteca no leía la base de datos del cliente.

## `No unique constraints found for model`

Causa: `upsert` o `upsertMany` sobre un modelo sin campo único, restricción ni `id`.

Solución: añada uno al esquema.

## `Raw upsert cannot process ... missing required fields`

Causa: a una fila nueva le falta un campo obligatorio.

Solución: pase el campo o dele un valor por defecto en el esquema.

## En SQLite, una búsqueda `notIn` larga falla

Causa: una lista de 1 000 a 10 000 valores puede superar los parámetros que SQLite admite en una consulta.

Solución: mantenga la lista por debajo de 1 000 valores.
