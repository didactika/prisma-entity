---
title: Definir una entidad
summary: Declare la clase de un modelo, sus propiedades y los tipos de sus relaciones.
order: 1
---

Necesita un cliente configurado, como en [Primer uso](page:getting-started/first-use).

1. Extienda `BaseEntity` con el tipo del registro.
2. Asigne a `static readonly model` el delegado del cliente.
3. Declare cada propiedad con `@Property()` y `declare`.

```ts
import { BaseEntity, Property } from '@didactika/prisma-entity';
import type { User as UserRecord } from '@prisma/client';
import { prisma } from './db';

export class Member extends BaseEntity<UserRecord> {
  static readonly model = prisma.user;

  @Property() declare email: string;
  @Property() declare name: string;
}
```

El modelo necesita un campo llamado `id`. `update`, `delete` y la búsqueda de registros existentes lo usan. `BaseEntity` ya declara `id`, así que no lo declare.

## Por qué importa `declare`

Escriba todas las propiedades con `declare`. Sin él, TypeScript puede generar un campo de clase que se asigna después del constructor y borra el valor que usted pasó. Ocurre con `target` `ES2022` o posterior salvo que `useDefineForClassFields` sea `false`.

## Validar o convertir un valor

Escriba su propio getter y setter, con el campo privado nombrado con `_`:

```ts
import { BaseEntity } from '@didactika/prisma-entity';
import type { User as UserRecord } from '@prisma/client';
import { prisma } from './db';

export class Contact extends BaseEntity<UserRecord> {
  static readonly model = prisma.user;

  declare private _email: string;

  get email(): string {
    return this._email;
  }

  set email(value: string) {
    this._email = value.toLowerCase();
  }
}
```

El constructor escribe directamente en `_email`, así que el setter no se ejecuta con los datos del constructor. Se ejecuta cuando asigna la propiedad después.

```ts
import { Contact } from './contact';

const contact = new Contact({ email: 'Ada@Example.com' });
console.log(contact.email);

contact.email = 'Ada@Example.com';
console.log(contact.email);
```

La primera línea imprime `Ada@Example.com` y la segunda `ada@example.com`.

## Declarar relaciones

El tipo de registro que genera Prisma no tiene campos de relación. Añádalos al tipo de la entidad, como hace `PostData` en [Primer uso](page:getting-started/first-use). [Guardar relaciones](page:guides/save-relations) indica qué escribe cada forma.

## Obtener datos planos

Los valores declarados con `@Property` se guardan con `_` en la instancia. `JSON.stringify(entity)` muestra esas claves. Use `toObject` o `toJson` para obtener los nombres del modelo:

```ts
import { User } from './entities';

const draft = new User({ email: 'alan@example.com', name: 'Alan' });

console.log(draft.toObject());
console.log(draft.toJson());
```
