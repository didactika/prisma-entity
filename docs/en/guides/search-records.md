---
title: Search records
summary: Combine conditions with and, or and not, follow relations and compare text and ranges.
order: 3
---

A search is a tree of plain objects. Pass it in `options.search`. It is combined with the filter with AND.

## Write conditions

A condition has a `field` and one operator.

```ts
import { User } from './entities';

const found = await User.findByFilter(
  {},
  {
    search: {
      and: [
        { field: 'name', like: 'a' },
        { or: [{ field: 'age', gte: 18 }, { field: 'age', isNull: true }] },
        { not: { field: 'email', endsWith: '@test.invalid' } },
      ],
    },
  },
);
```

An array at the root means AND:

```ts
import { User } from './entities';

const found = await User.findByFilter({}, {
  search: [
    { field: 'createdAt', between: [new Date('2026-01-01'), new Date('2030-01-01')] },
    { field: 'age', lte: 40, orNull: true },
  ],
});
```

## Apply one condition to several fields

```ts
import { anyOf } from '@didactika/prisma-entity';
import { User } from './entities';

const found = await User.findByFilter({}, { search: anyOf(['name', 'email'], { like: 'ada' }) });
```

`allOf` does the same with AND.

## Follow relations

Use dots. For a relation with many records, `relation` says how many must match: `some` (default), `every` or `none`.

```ts
import { User } from './entities';

const authors = await User.findByFilter({}, { search: { field: 'posts.title', like: 'prisma' } });
const others = await User.findByFilter({}, {
  search: { field: 'posts.tags.name', equals: 'draft', relation: 'none' },
});
```

## Build a search from form fields

```ts
import { SearchUtils } from '@didactika/prisma-entity';
import { User } from './entities';

const form = { name: 'Ada', email: '' };

const found = await User.findByFilter({}, {
  search: { or: SearchUtils.conditionsFrom(form, 'like') },
});
```

Fields that are empty or are not text are skipped.

In a read, a condition with an empty value adds nothing. If no condition is left, the search adds nothing and only the filter applies. `deleteByFilter` and `updateByFilter` [do not drop conditions](page:reference/search#operators).

[Search](page:reference/search) lists every operator, the letter case rules and JSON paths.
