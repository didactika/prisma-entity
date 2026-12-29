---
title: Security
summary: What to check before data that comes from a client reaches a filter, a search or a write.
order: 5
---

The library has no notion of users or permissions. It runs what you pass to it. Check client input in your own code.

## Object keys name the fields to write

Field names given to raw batch operations are checked against the model and escaped.

Every field of the model can be written. Build each object from the fields that you allow:

```ts
import { User } from './entities';

const body: Record<string, unknown> = { id: 1, name: 'Ada', unexpected: true };

await User.updateManyById([{ id: Number(body.id), name: String(body.name) }]);
```

## Searches can reach any field

A search names fields by path, such as `author.email`. A client that sends the search tree can filter on any field and relation of the model, including fields that you never return. Filtering on a value can reveal it.

Accept only the fields that you list, or build the tree yourself from a few parameters.

## Filters that match everything

Reads ignore empty values. If nothing is left, `findByFilter` returns every row.

- In `findByFilter` and `countByFilter`, `''`, `undefined` and `[]` are ignored. A nested object with one empty value is ignored as a whole. `null` is a value, also inside a nested object.
- `deleteByFilter` and `updateByFilter` never leave part of `filter` or `search` out. `''`, `0` and `false` are applied as values. `undefined`, an empty list, an empty nested object or a condition that cannot be applied throws.
- An empty `filter` with no `search` still matches every row.
- An empty `like`, `startsWith` or `endsWith` matches every value that is not `null`, so a write rejects it.

Check the values before a delete or an update.

> [!IMPORTANT]
> Before 3.1.4, `deleteByFilter` and `updateByFilter` also ignored empty values, so they could act on every row.

## Errors and logs

The library writes errors to `console.error` with the message of the database. Those messages can contain names of tables and columns. Do not send them to clients.
