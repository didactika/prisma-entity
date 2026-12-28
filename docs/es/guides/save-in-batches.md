---
title: Guardar por lotes
summary: Crear, hacer upsert, actualizar y borrar muchos registros, y saber qué informa cada llamada.
order: 5
---

Los ejemplos usan las clases de [Primer uso](page:getting-started/first-use).

## Crear muchos

```ts
import { User } from './entities';

const items = [
  { email: 'one@example.com', name: 'One' },
  { email: 'two@example.com', name: 'Two' },
];

const created = await User.createMany(items, { skipDuplicates: true });

if (created !== items.length) {
  console.warn(`Created ${created} of ${items.length}`);
}
```

Compare siempre el número con lo que esperaba.

- Se quitan los elementos que repiten un valor único dentro de la lista. Se queda el primero.
- Un grupo que falla se registra y sus registros no se cuentan. Dentro de una [transacción](page:guides/use-transactions), el error se lanza.
- En PostgreSQL, los registros que chocan se omiten en la propia sentencia.
- En las demás bases de datos, un grupo con un choque se vuelve a escribir registro a registro y se dejan fuera los que chocan. Dentro de una transacción esto requiere `skipDuplicates: true`, salvo en MySQL: sin ello, el choque lanza un error.
- En MongoDB dentro de una transacción, `skipDuplicates` busca los registros guardados antes de escribir.
- Dentro de una transacción, pase `skipDuplicates: true` si espera choques.

Una fila que viola una clave foránea no es un choque: se registra, o se lanza dentro de una transacción.

## Upsert de muchos

```ts
import { User } from './entities';

const result = await User.upsertMany([
  { email: 'one@example.com', name: 'Uno' },
  { email: 'three@example.com', name: 'Three' },
]);

console.log(result.counts.created, result.counts.updated, result.counts.unchanged);
console.log(result.items.createdIds);
```

- El modelo necesita un campo o una restricción única.
- Si el mismo valor único aparece dos veces en la lista, se escribe el último. El otro cuenta como sin cambios.
- Los contadores y las listas de identificadores se calculan por separado. Pueden no coincidir.
- En PostgreSQL, SQLite y SQL Server, la sentencia SQL compara por una sola restricción del modelo: la primera `@@unique`; si no, el primer campo `@unique`; si no, un `@@id` compuesto; si no, `id`.
- Una fila a la que le falta un campo obligatorio sin valor por defecto solo actualiza un registro existente. Si no hay ninguno, la llamada lanza un error.

### Elegir cómo escribe

| `useRawQuery` | Cómo escribe | Úselo cuando |
|---|---|---|
| `true` (por defecto) | Una sentencia SQL por grupo, en bases de datos SQL | Importa la velocidad |
| `false` | `create` y `update` de Prisma, un registro cada vez | Necesita middleware o extensiones |

Con la sentencia SQL, una clave que no es un campo del modelo lanza un error. Las relaciones se admiten.

```ts
import { User } from './entities';

await User.upsertMany([{ email: 'one@example.com', name: 'One' }], { useRawQuery: false });
```

### Valores que el SQL directo cambia

`upsertMany` con la sentencia SQL y `updateManyById` convierten los valores por su cuenta.

| Valor | Qué ocurre |
|---|---|
| `NaN`, `Infinity` | Se escriben como `NULL` |

Las fechas conservan los milisegundos y los filtros de fecha de Prisma las encuentran.

> [!NOTE]
> Antes de la 3.1.4, las escrituras con SQL directo perdían los milisegundos de las fechas, las guardaban en SQLite en un formato que los filtros de Prisma no encontraban, no las escribían en `updateManyById` y duplicaban las barras invertidas fuera de MySQL.

### Observar un upsert

```ts
import { User } from './entities';

await User.upsertMany([{ email: 'four@example.com', name: 'Four' }], {
  hooks: {
    before: ({ modelName, totalItems }) => console.log(modelName, totalItems),
    after: ({ result }) => console.log(result.created.count, result.created.items),
  },
});
```

Los hooks globales de [Configuración](page:reference/configuration) se ejecutan primero y después los de la llamada. Una lista vacía no ejecuta ninguno.

## Actualizar muchos por id

```ts
import { User } from './entities';

const changed = await User.updateManyById([
  { id: 1, name: 'First' },
  { id: 2, age: 50 },
]);
```

- En bases de datos SQL escribe una sentencia por grupo. Asigna `@updatedAt` a los elementos que cambian una columna y no lo llevan.
- Los identificadores pueden ser números o texto. Los elementos sin `id` se omiten.
- En bases de datos SQL, una clave que no es un campo del modelo lanza un error. Las relaciones se ignoran.
- Un grupo que falla se registra y el resultado cuenta las filas que cambiaron. Dentro de una transacción, el error se lanza.
- Los nombres de campo que se pasan a las operaciones por lotes con SQL directo se comprueban contra el modelo y se escapan.

Para escribir un mismo cambio en todos los registros que coinciden, use `updateByFilter`.

## Borrar muchos

```ts
import { User } from './entities';

const removed = await User.deleteByIds([1001, 1002]);
```

Un grupo que falla se registra y no se cuenta.
