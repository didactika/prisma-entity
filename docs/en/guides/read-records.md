---
title: Read records
summary: Find, count, sort, paginate and include relations.
order: 2
---

The examples use the classes of [First use](page:getting-started/first-use).

## Find by equality

The first argument is a filter. Every value in it must match.

```ts
import { Post, User } from './entities';

const adults = await User.findByFilter({ age: 36 });
const withoutAge = await User.findByFilter({ age: null });
const byAuthor = await Post.findByFilter({ author: { id: 1 } });
```

- A value compares by equality. `null` means `IS NULL`. On MongoDB it matches a field that the document does not have only with `mongodb.nullMatchesMissing`. See [Operators](page:reference/search#operators).
- A nested object filters on a relation.
- A list filters a list of scalars: the column must contain all the values.
- In a read, `''`, `undefined` and `[]` are ignored. An empty filter matches every record. See [Security](page:concepts/security#filters-that-match-everything).

For other conditions, use [a search](page:guides/search-records).

## Get one record

```ts
import { User } from './entities';

const first = await User.findByFilter({ email: 'ada@example.com' }, { onlyOne: true });
```

The result is the record, or `null`.

## Sort and paginate

Pass the four values of `pagination`. `skip` and `take` go to the database. `page` and `pageSize` come back in the answer.

```ts
import type { FindByFilterOptions } from '@didactika/prisma-entity';
import type { User as UserRecord } from '@prisma/client';
import { User } from './entities';

const page = 1;
const pageSize = 20;

const result = (await User.findByFilter(
  {},
  {
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    pagination: { page, pageSize, skip: (page - 1) * pageSize, take: pageSize },
  },
)) as FindByFilterOptions.PaginatedResponse<UserRecord>;

console.log(result.total, result.data.length);
```

The answer is `{ total, page, pageSize, data }`. The return type of `findByFilter` covers every shape, so you state the one you asked for.

> [!IMPORTANT]
> When the filter is empty and the root of the search is `or`, the library reads every matching record, then sorts and cuts the page in memory. The same happens with a single condition that has `orNull`. Sorting then works on fields of the record only, not on relations.

## Count

```ts
import { User } from './entities';

const total = await User.countByFilter({ age: 36 });
```

`countByFilter` takes a filter, not a search.

## Include relations

Name each relation and, inside it, the relations of that record. `'*'` includes every direct relation.

```ts
import { Post, User } from './entities';

const posts = await Post.findByFilter({}, { relationsToInclude: [{ author: [] }, { tags: [] }] });
const everything = await Post.findByFilter({}, { relationsToInclude: '*' });
const deep = await User.findByFilter({}, { relationsToInclude: [{ posts: [{ tags: [] }] }] });
```

Names that are not relations are ignored. The library builds up to four levels of nested relations.
