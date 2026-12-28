---
id: UC-007
name: deleteRecords
title: Borrar registros
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-007
layout: single
includes: 
extends: 
entryPoints: 
interface: api
---

# UC-007 Borrar registros

Objetivo: Borrar un registro, muchos por id o todos los que coinciden.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Escritura |

## Precondiciones

- La biblioteca está configurada.

## Postcondiciones

- Éxito: El `id` borrado o el número de registros borrados.
- Fallo: Registra el error y devuelve `0` o un número menor.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `delete()`, `deleteByIds()` o `deleteByFilter()` | Construye la condición, en grupos para una lista de identificadores |
| 2 |  | Llama a Prisma y devuelve el `id` o el recuento |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | La base de datos lo rechaza | Registra el error | Devuelve `0` o lo borrado |
| A2 | 1 | Falta `id` en `delete()`, o una condición que `deleteByFilter()` no puede aplicar | Lanza un `Error` | Termina |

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

state "deleteRecords" as deleteRecords {
  state "Turno del desarrollador" as Request
  state valid <<choice>>
  state "Borrando" as Deleting
  state "Error anotado" as Logged
  state "Devuelve recuento o id" as Deleted
  state "Error lanzado" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> valid : delete, deleteByFilter
  valid -down[bold]-> Deleting : [condición]
  valid -down[dashed]--> Refused : error: [entrada no válida] A2
  Refused -down-> [*]
  Deleting -down[bold]-> Deleted
  Deleting -down[dashed]-> Logged : error: A1
  Logged -down-> Deleted
  Deleted -down[bold]-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `Entidad` | entity | Registro identificado por `id` | main, A1, A2 |
| `DeleteController` | control | Construye y ejecuta el borrado | main, A1, A2 |

## Diseño

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `BaseEntity.delete` | method | `src/core/base-entity.ts:716` | main, A1, A2 |
| `BaseEntity.deleteByFilter` | method | `src/core/base-entity.ts:746` | main, A1, A2 |
| `BaseEntityBatch.deleteByIds` | method | `src/core/base-entity-batch.ts:1854` | main, A1, A2 |
| `BaseEntityQuery.deleteByFilter` | method | `src/core/base-entity-query.ts:315` | main, A1, A2 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `BaseEntity.delete` | `src/core/base-entity.ts:716` | leído |
| `BaseEntity.deleteByFilter` | `src/core/base-entity.ts:746` | leído |
| `BaseEntityBatch.deleteByIds` | `src/core/base-entity-batch.ts:1854` | leído |
| `BaseEntityQuery.deleteByFilter` | `src/core/base-entity-query.ts:315` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0071 | main, A1, A2 | `tests/base-entity.test.ts` | pasa con SQLite |
| TC-0072 | main, A1, A2 | `tests/integration/null-filter.integration.test.ts` | pasa con SQLite |
