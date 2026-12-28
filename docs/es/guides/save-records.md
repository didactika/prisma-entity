---
title: Guardar un registro
summary: Crear, actualizar, hacer upsert y borrar un solo registro.
order: 4
---

Los ejemplos usan las clases de [Primer uso](page:getting-started/first-use).

## Crear

```ts
import { User } from './entities';

const user = new User({ email: 'linus@example.com', name: 'Linus' });
const record = await user.create();

console.log(record.id, user.id);
```

`create` lanza el error de Prisma cuando la escritura falla.

## Actualizar

Construya una instancia con el `id` y los campos que cambian. Después llame a `update`.

```ts
import { User } from './entities';

const record = await new User({ email: 'barbara@example.com', name: 'Barbara' }).create();

await new User({ id: record.id, name: 'Barbara Liskov' }).update();
```

`update` escribe todos los campos que lleva la instancia. Un valor `@updatedAt` igual al guardado se deja fuera, así que Prisma escribe la hora actual. Para comprobarlo, `update` lee antes el registro cuando la instancia lleva ese campo.

`update` escribe campos escalares y enlaza un único registro relacionado. Ignora las listas de registros relacionados salvo que pase `handleRelations: true`. Consulte [Guardar relaciones](page:guides/save-relations).

`update` nunca escribe `createdAt`.

## Upsert

`upsert` busca un registro con los mismos campos únicos. Lo crea, lo actualiza o lo devuelve sin cambios.

```ts
import { User } from './entities';

await User.upsert({ email: 'ada@example.com', name: 'Ada' });
await User.upsert({ email: 'ada@example.com', name: 'Ada Lovelace' });
```

- El modelo necesita un campo o una restricción única. Sin ellos, solo puede coincidir `id`.
- Antes de comparar, recorta los textos y trata `''` como `null`. Un cambio que sea solo de ese tipo no se escribe.
- Primero lee y después escribe. Dos procesos pueden decidir crear a la vez, y entonces uno falla.

## Borrar

```ts
import { User } from './entities';

const user = new User({ email: 'temp@example.com', name: 'Temp' });
await user.create();

const deleted = await user.delete();

if (deleted === 0) {
  throw new Error('The user was not deleted');
}
```

> [!IMPORTANT]
> `delete` no lanza ningún error cuando la base de datos lo rechaza, por ejemplo por una clave foránea o un registro que no existe. Registra el error y devuelve `0`.

## Borrar o cambiar lo que coincide

```ts
import { User } from './entities';

await User.updateByFilter({ age: null }, { age: 30 }, { search: { field: 'name', like: 'temp' } });
await User.deleteByFilter({ email: 'temp@example.com' });
```

Ambos devuelven el número de registros. Cuando la base de datos rechaza la sentencia, registran el error y devuelven `0`. Cuando no se puede aplicar parte de `filter` o `search`, como un valor `undefined`, lanzan un error antes de escribir.

> [!CAUTION]
> Un filtro vacío sin búsqueda coincide con todos los registros.
