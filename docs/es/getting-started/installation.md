---
title: Instalación
summary: Requisitos, cómo instalar, actualizar y quitar la biblioteca, y la configuración de TypeScript que necesita.
order: 2
---

## Requisitos

- Node.js 18.18 o posterior.
- Un proyecto con Prisma 6: `@prisma/client` `>=6.0.0 <7.0.0`.
- TypeScript con `experimentalDecorators`, si usa el decorador `@Property`.
- La biblioteca toma el tipo de base de datos de su cliente. Lee la variable de entorno `DATABASE_URL` para el tamaño del pool de conexiones. Consulte [Configuración](page:reference/configuration#variables-de-entorno).

## Instalar

```bash
npm install @didactika/prisma-entity @prisma/client@6
npm install --save-dev prisma@6 typescript
```

## Configuración de TypeScript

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

El paquete incluye compilaciones CommonJS y de módulos ES con sus declaraciones de tipos.

## Actualizar

```bash
npm install @didactika/prisma-entity@latest
```

Antes de cambiar de versión mayor, lea [Compatibilidad](page:reference/compatibility).

El paquete se publicaba antes como `prisma-entity-framework`. Ese nombre está obsoleto. Para pasar al nuevo, sustituya el paquete y las importaciones:

```bash
npm uninstall prisma-entity-framework
npm install @didactika/prisma-entity
```

## Quitar

```bash
npm uninstall @didactika/prisma-entity
```

La biblioteca no guarda nada propio en su base de datos.

## Siguiente

[Primer uso](page:getting-started/first-use).
