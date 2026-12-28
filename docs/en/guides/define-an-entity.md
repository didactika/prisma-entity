---
title: Define an entity
summary: Declare the class of a model, its properties and the types of its relations.
order: 1
---

You need a configured client, as in [First use](page:getting-started/first-use).

1. Extend `BaseEntity` with the type of the record.
2. Set `static readonly model` to the delegate of the client.
3. Declare each property with `@Property()` and `declare`.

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

The model needs a field named `id`. `update`, `delete` and the search for existing records use it. `BaseEntity` already declares `id`, so you do not declare it.

## Why `declare` matters

Write every property with `declare`. Without it, TypeScript can emit a class field that is set after the constructor, and that erases the value you passed. This happens with `target` `ES2022` or later unless `useDefineForClassFields` is `false`.

## Validate or convert a value

Write your own getter and setter, with the private field named with `_`:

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

The constructor writes to `_email` directly, so the setter does not run for constructor data. It runs when you assign the property later.

```ts
import { Contact } from './contact';

const contact = new Contact({ email: 'Ada@Example.com' });
console.log(contact.email);

contact.email = 'Ada@Example.com';
console.log(contact.email);
```

The first line prints `Ada@Example.com` and the second one `ada@example.com`.

## Declare relations

The record type that Prisma generates has no relation fields. Add them to the type of the entity, as `PostData` does in [First use](page:getting-started/first-use). [Save relations](page:guides/save-relations) says what each shape writes.

## Get plain data

Values declared with `@Property` are stored with `_` in the instance. `JSON.stringify(entity)` shows those keys. Use `toObject` or `toJson` to get the names of the model:

```ts
import { User } from './entities';

const draft = new User({ email: 'alan@example.com', name: 'Alan' });

console.log(draft.toObject());
console.log(draft.toJson());
```
