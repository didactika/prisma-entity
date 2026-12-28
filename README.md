# prisma-entity

[![npm version](https://img.shields.io/npm/v/%40didactika%2Fprisma-entity.svg?logo=npm)](https://www.npmjs.com/package/@didactika/prisma-entity)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Entity classes over Prisma Client. Declare a class for a Prisma model and use it to create, update, delete, search, paginate, upsert and process records in batches.

The package was published as `prisma-entity-framework` before. That name is deprecated.

## Requirements

- Node.js 18.18 or later, as Prisma 6 requires.
- `@prisma/client` `>=6.0.0 <7.0.0`.
- `experimentalDecorators` in TypeScript, to use `@Property`.

## Install

```bash
npm install @didactika/prisma-entity @prisma/client@6
```

## Example

```ts
import { PrismaClient, type User as UserRecord } from '@prisma/client';
import { BaseEntity, Property, configurePrisma } from '@didactika/prisma-entity';

const prisma = new PrismaClient();
configurePrisma(prisma);

class User extends BaseEntity<UserRecord> {
  static readonly model = prisma.user;

  @Property() declare email: string;
  @Property() declare name: string;
}

async function main(): Promise<void> {
  await User.upsert({ email: 'ada@example.com', name: 'Ada' });

  const found = await User.findByFilter({}, { search: { field: 'name', like: 'ad' } });
  console.log(found);
}

main();
```

## Before you use it

- `deleteByFilter` and `updateByFilter` with an empty filter and no search act on every row, and `like: ''` matches every value that is not `null`.
- `updateManyById` and `upsertMany` can write any field of the model. Build each object from the fields that you allow. See [Security](https://docs.didactika.org/en/packages/prisma-entity/concepts/security/).

## Documentation

- [Installation](https://docs.didactika.org/en/packages/prisma-entity/getting-started/installation/) and [First use](https://docs.didactika.org/en/packages/prisma-entity/getting-started/first-use/)
- [Guides](https://docs.didactika.org/en/packages/prisma-entity/guides/define-an-entity/) and [Troubleshooting](https://docs.didactika.org/en/packages/prisma-entity/guides/troubleshooting/)
- [API](https://docs.didactika.org/en/packages/prisma-entity/reference/api/), [Search](https://docs.didactika.org/en/packages/prisma-entity/reference/search/), [Configuration](https://docs.didactika.org/en/packages/prisma-entity/reference/configuration/) and [Errors](https://docs.didactika.org/en/packages/prisma-entity/reference/errors/)
- [Compatibility](https://docs.didactika.org/en/packages/prisma-entity/reference/compatibility/) and [Move from 2.x](https://docs.didactika.org/en/packages/prisma-entity/guides/move-from-2x/)

The same pages are in [`docs/`](docs/en/index.md), in English and Spanish.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE). Authors: [Eduardo Estrada](https://github.com/e2rd0) and [Hector Arrechea](https://github.com/hector-ae21).
