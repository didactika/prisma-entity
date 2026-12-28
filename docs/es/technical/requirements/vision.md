---
id: VIS
status: draft
origin: code
sourceOfTruth: code
---

# Visión

## Problema

El código que usa Prisma repite la misma preparación en torno a cada modelo: filtros, búsquedas, upserts, lotes y enlaces de relaciones.

## Usuarios

Desarrolladores de backends en TypeScript que usan Prisma 6.

## Objetivos

Ofrecer esas operaciones mediante una clase por modelo, sobre el cliente de Prisma de la aplicación.

## Fuera del alcance

Esquema, migraciones, conexiones y permisos.
