---
id: RQ
status: draft
origin: code
sourceOfTruth: code
---

# Catálogo de requisitos

## Funcionales

| ID | Requisito | Prioridad | Origen | Confirmado por | Casos de uso |
| --- | --- | --- | --- | --- | --- |
| RF-001 | La biblioteca recibe un cliente de Prisma y opciones globales antes de cualquier operación | Imprescindible | código | observado `src/core/config.ts:141` | `configureLibrary()` |
| RF-002 | Una clase puede representar un modelo de Prisma y contener sus valores | Imprescindible | código | observado `src/core/base-entity.ts:52` | `defineEntity()` |
| RF-003 | Los registros se pueden leer y contar por igualdad y por una búsqueda booleana, con orden, páginas y relaciones | Imprescindible | código | observado `src/core/base-entity.ts:129` | `findRecords()` |
| RF-004 | Se puede crear un registro o una lista, enlazando registros relacionados | Imprescindible | código | observado `src/core/base-entity.ts:251` | `createRecords()` |
| RF-005 | Los registros se pueden cambiar por id, uno o muchos, y por filtro y búsqueda | Imprescindible | código | observado `src/core/base-entity.ts:568` | `updateRecords()` |
| RF-006 | Un registro o una lista se crea o actualiza según sus campos únicos, y quien llama sabe cuál | Imprescindible | código | observado `src/core/base-entity.ts:327` | `upsertRecords()` |
| RF-007 | Los registros se pueden borrar por id, uno o muchos, y por filtro y búsqueda | Imprescindible | código | observado `src/core/base-entity.ts:716` | `deleteRecords()` |
| RF-008 | Varias operaciones de entidades pueden compartir una transacción | Imprescindible | código | observado `src/core/transaction-context.ts:96` | `runAtomicOperations()` |

## No funcionales

| ID | Atributo de calidad | Requisito | Medida | Prioridad |
| --- | --- | --- | --- | --- |
| RNF-001 | Portabilidad | Las pruebas de integración se ejecutan en SQLite, MySQL, PostgreSQL y MongoDB | `.github/workflows/ci.yml:51` | Imprescindible |

## Reglas de negocio

Las reglas están en el [modelo de dominio](../domain/README.md).
