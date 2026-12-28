---
id: UC-006
name: upsertRecords
title: Hacer upsert de registros
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-006
layout: single
includes: 
extends: 
entryPoints: executeRawUpsertBatch, getUpsertMetadata, clearUpsertMetadataCache, buildPostgreSQLUpsert, buildMySQLUpsert, buildSQLiteUpsert, buildSQLServerUpsert, buildPreCountQuery, parseUpsertResults
interface: api
---

# UC-006 Hacer upsert de registros

Objetivo: Crear o actualizar registros identificados por sus campos únicos.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Escritura |

## Precondiciones

- El modelo tiene un campo único, una restricción o `id`.

## Postcondiciones

- Éxito: El registro, o contadores e identificadores de creados, actualizados y sin cambios.
- Fallo: Lanza un error si no hay con qué comparar o fallan todos los grupos.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `upsert(data)` o `upsertMany(items)` | Lee las restricciones únicas y prepara los valores |
| 2 |  | Busca los registros guardados y ejecuta los hooks `before` |
| 3 |  | Escribe y ejecuta los hooks `after` |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 3 | PostgreSQL, modo directo, todos los elementos con los mismos campos | Usa una tabla temporal de preparación | Devuelve el resultado |
| A2 | 3 | MongoDB o `useRawQuery: false` | Escribe con llamadas a Prisma | Devuelve el resultado |
| A3 | 1 | Sin restricción única, o una clave que no es un campo en un `upsertMany()` con SQL directo | Lanza un `Error` | Termina |

## Especificación

![Especificación](./specification.svg)

```plantuml specification
@startuml
!theme plain
skinparam linetype polyline
skinparam nodesep 100
skinparam ranksep 60
hide empty description
top to bottom direction

state "upsertRecords" as upsertRecords {
  state "Turno del desarrollador" as Request
  state unique <<choice>>
  state "Registros guardados hallados" as Matched
  state path <<choice>>
  state "Upsert en SQL" as Raw
  state "Tabla temporal" as Staging
  state "Llamadas a Prisma" as Calls
  state "Hooks after ejecutados" as Written
  state "Error lanzado" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> unique : upsert, upsertMany
  unique -down[bold]-> Matched : [comparable]
  unique -down[dashed]-> Refused : error: [entrada no válida] A3
  Refused -down-> [*]
  Matched -down[bold]-> path : before
  path -down--> Staging : [PostgreSQL] A1
  path -down[bold]-> Raw : [otro SQL]
  path -down-> Calls : [MongoDB] A2
  Raw -down[bold]-> Written
  Staging -down-> Written
  Calls -down-> Written
  Written -down[bold]-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `Entidad` | entity | Valores que escribir | main, A1, A2, A3 |
| `DescripcionModelo` | entity | Restricciones únicas y columnas | main, A1, A2, A3 |
| `UpsertController` | control | Elige la vía de escritura | main, A1, A2, A3 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Desarrollador" as Developer
participant BaseEntityBatch
participant ModelUtils
participant "Prisma" as Prisma
Developer -> BaseEntityBatch : upsertMany(items)
BaseEntityBatch -> ModelUtils : getUniqueConstraints(model)
alt PostgreSQL, mismos campos
  BaseEntityBatch -> Prisma : SQL con tabla temporal
else resto de SQL directo
  BaseEntityBatch -> Prisma : findMany(OR)
  BaseEntityBatch -> Prisma : INSERT ... ON CONFLICT / MERGE
else MongoDB o useRawQuery: false
  BaseEntityBatch -> Prisma : findMany(OR)
  BaseEntityBatch -> Prisma : create() / update()
end
BaseEntityBatch --> Developer : contadores, elementos
opt A3: entrada no válida
  BaseEntityBatch --> Developer : error
end
@enduml
```

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `BaseEntity.upsert` | method | `src/core/base-entity.ts:324` | main, A1, A2, A3 |
| `BaseEntityBatch.upsertMany` | method | `src/core/base-entity-batch.ts:419` | main, A1, A2, A3 |
| `executeRawUpsertBatch` | function | `src/core/upsert-utils.ts:996` | main, A1, A2, A3 |
| `executeMassivePostgresUpsert` | function | `src/core/upsert-utils.ts:763` | main, A1, A2, A3 |
| `ModelUtils.getUniqueConstraints` | method | `src/core/model-utils.ts:498` | main, A1, A2, A3 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `BaseEntity.upsert` | `src/core/base-entity.ts:324` | leído |
| `BaseEntityBatch.upsertMany` | `src/core/base-entity-batch.ts:419` | leído |
| `executeRawUpsertBatch` | `src/core/upsert-utils.ts:996` | leído |
| `executeMassivePostgresUpsert` | `src/core/upsert-utils.ts:763` | leído |
| `ModelUtils.getUniqueConstraints` | `src/core/model-utils.ts:498` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0061 | main, A1, A2, A3 | `tests/upsert.test.ts` | pasa con SQLite |
| TC-0062 | main, A1, A2, A3 | `tests/integration/upsert-comparison.integration.test.ts` | pasa con SQLite |
| TC-0063 | main, A1, A2, A3 | `tests/integration/massive-postgres-upsert.integration.test.ts` | pasa con SQLite |
