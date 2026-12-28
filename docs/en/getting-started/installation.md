---
title: Installation
summary: Requirements, how to install, update and remove the library, and the TypeScript settings it needs.
order: 2
---

## Requirements

- Node.js 18.18 or later.
- A project with Prisma 6: `@prisma/client` `>=6.0.0 <7.0.0`.
- TypeScript with `experimentalDecorators`, if you use the `@Property` decorator.
- The library takes the type of database from your client. It reads the `DATABASE_URL` environment variable for the size of the connection pool. See [Configuration](page:reference/configuration#environment-variables).

## Install

```bash
npm install @didactika/prisma-entity @prisma/client@6
npm install --save-dev prisma@6 typescript
```

## TypeScript settings

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "strict": true,
    "experimentalDecorators": true
  }
}
```

The package ships CommonJS and ES module builds with type declarations.

## Update

```bash
npm install @didactika/prisma-entity@latest
```

Before a change of major version, read [Compatibility](page:reference/compatibility).

The package was published as `prisma-entity-framework` before. That name is deprecated. To change to the new one, replace the package and the imports:

```bash
npm uninstall prisma-entity-framework
npm install @didactika/prisma-entity
```

## Remove

```bash
npm uninstall @didactika/prisma-entity
```

The library stores nothing of its own in your database.

## Next

[First use](page:getting-started/first-use).
