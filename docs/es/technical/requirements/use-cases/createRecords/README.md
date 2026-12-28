---
id: UC-004
name: createRecords
title: Crear registros
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-004
layout: single
includes: 
extends: 
entryPoints: 
interface: api
---

# UC-004 Crear registros

Objetivo: Guardar uno o muchos registros, con sus enlaces.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Escritura |

## Precondiciones

- La biblioteca está configurada.

## Postcondiciones

- Éxito: El registro, o el número de registros creados.
- Fallo: `create` lanza un error. `createMany` registra los grupos que fallan, y lanza un error dentro de una transacción.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `create()` o `createMany(items)` | Convierte las relaciones en enlaces o creaciones anidadas |
| 2 |  | En una lista, quita valores únicos repetidos y la divide en grupos |
| 3 |  | Escribe y después enlaza las relaciones de lista |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 3 | Falla un grupo de una lista | Lo registra y cuenta solo lo creado. Dentro de una transacción, lanza un error | Devuelve el número, o termina |
| A2 | 3 | La base de datos rechaza `create` | Lanza el error de Prisma | Termina |
| A3 | 1 | Un registro con `create()` | Procesa sus relaciones y llama a Prisma una vez | Devuelve el registro |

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

state "createRecords" as createRecords {
  state "Turno del desarrollador" as Request
  state amount <<choice>>
  state "Un registro escrito" as Single
  state "Grupos escritos" as Groups
  state "Grupo fallido anotado" as Logged
  state "Relaciones enlazadas" as Linked
  state "Error de Prisma lanzado" as Failed

  [*] -down[bold]-> Request
  Request -down[bold]-> amount
  amount -down-> Single : [uno] A3
  amount -down[bold]-> Groups : [lista]
  Single -down[dashed]-> Failed : error: [rechazada] A2
  Failed -down-> [*]
  Groups -down-> Logged : error: A1
  Groups -down[bold]-> Linked
  Logged -down-> Linked
  Single -down-> [*]
  Linked -down[bold]-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `Entidad` | entity | Valores que guardar | main, A1, A2, A3 |
| `BatchController` | control | Agrupa, escribe y enlaza | main, A1, A2, A3 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Desarrollador" as Developer
participant BaseEntityBatch
participant DataUtils
participant "Prisma" as Prisma
Developer -> BaseEntityBatch : createMany(items)
BaseEntityBatch -> DataUtils : extractManyToManyRelations()
BaseEntityBatch -> DataUtils : processRelations()
loop cada grupo
  BaseEntityBatch -> Prisma : createMany(group)
  opt A1
    note right of BaseEntityBatch : logError()
  end
end
opt relaciones de lista
  BaseEntityBatch -> Prisma : findMany(OR)
  BaseEntityBatch -> DataUtils : applyManyToManyRelations()
  DataUtils -> Prisma : update()
end
BaseEntityBatch --> Developer : número de creados
opt A2: la base de datos rechaza create()
  BaseEntity --> Developer : error
end
@enduml
```

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `BaseEntity.create` | method | `src/core/base-entity.ts:249` | main, A1, A2, A3 |
| `BaseEntityBatch.createMany` | method | `src/core/base-entity-batch.ts:118` | main, A1, A2, A3 |
| `DataUtils.processRelations` | method | `src/core/data-utils.ts:152` | main, A1, A2, A3 |
| `DataUtils.applyManyToManyRelations` | method | `src/core/data-utils.ts:423` | main, A1, A2, A3 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `BaseEntity.create` | `src/core/base-entity.ts:249` | leído |
| `BaseEntityBatch.createMany` | `src/core/base-entity-batch.ts:118` | leído |
| `DataUtils.processRelations` | `src/core/data-utils.ts:152` | leído |
| `DataUtils.applyManyToManyRelations` | `src/core/data-utils.ts:423` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0041 | main, A1, A2, A3 | `tests/base-entity.test.ts` | pasa con SQLite |
| TC-0042 | main, A1, A2, A3 | `tests/integration/many-to-many.integration.test.ts` | pasa con SQLite |
