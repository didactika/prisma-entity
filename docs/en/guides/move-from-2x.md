---
title: Move from 2.x
summary: What changes when you go from 2.x to 3.x, above all the search contract.
order: 8
---

1. Change the package. 3.x is published as `@didactika/prisma-entity`. See [Installation](page:getting-started/installation#update).
2. Rewrite each search.
3. Replace each list of filters.
4. Decide how you want text search to treat letter case.
5. Compile. TypeScript reports the removed names.

## Searches

`options.search` is now a tree. `stringSearch`, `rangeSearch`, `listSearch` and `grouping` are gone, and nothing translates them.

| 2.x | 3.x |
|---|---|
| `mode: 'LIKE'`, `'EXACT'`, `'STARTS_WITH'`, `'ENDS_WITH'` | `like`, `equals`, `startsWith`, `endsWith` |
| `rangeSearch: [{ keys, min, max }]` | `{ field, between: [min, max] }` |
| `includeNull: true` | `orNull: true` |
| `listSearch` with `IN`, `NOT_IN`, `HAS_SOME`, `HAS_EVERY` | `in`, `notIn`, `hasSome`, `hasEvery` |
| Entry with `grouping: 'and'` | A condition inside the root array |
| Entry with `grouping: 'or'` over several keys | `anyOf([...], { ... })` |
| `group: 'x'` | Its own `or` node |
| `SearchUtils.getCustomSearchOptionsForAll(obj, mode)` | `SearchUtils.conditionsFrom(obj, operator)` |

```ts
import { anyOf, type Search } from '@didactika/prisma-entity';

const search: Search.Input = [
  anyOf(['name', 'email'], { like: 'john' }),
  { field: 'age', gte: 18 },
];
```

`SearchBuilder` and `ConditionUtils.string`, `range` and `list` are also gone.

## Filters

`filter` is one object. A list of filters with `filterGrouping: 'or'` becomes a search:

```ts
import { User } from './entities';

const found = await User.findByFilter({}, {
  search: { or: [{ field: 'age', equals: 20 }, { field: 'age', equals: 30 }] },
});
```

## Letter case

`like`, `startsWith` and `endsWith` now ignore letter case by default. On PostgreSQL and MongoDB, they can return more records than before. To keep the earlier behavior:

```ts
import { configurePrisma } from '@didactika/prisma-entity';
import { prisma } from './db';

configurePrisma(prisma, { caseInsensitiveSearch: false });
```

## Keep 2.x for now

2.x receives maintenance fixes only, no new features.
