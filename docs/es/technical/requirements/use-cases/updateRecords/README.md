---
id: UC-005
name: updateRecords
title: Actualizar registros
actor: Developer
package: Writing
status: draft
origin: code
sourceOfTruth: code
requirement: RF-005
layout: single
includes: 
extends: 
entryPoints: 
interface: api
---

# UC-005 Actualizar registros

Objetivo: Cambiar un registro, muchos por id o todos los que coinciden.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Escritura |

## Precondiciones

- La biblioteca está configurada. Los cambios por id llevan el `id`.

## Postcondiciones

- Éxito: El registro actualizado o el número de registros cambiados.
- Fallo: `update` lanza un error. En los demás métodos, un error de la base de datos se registra y reduce el recuento, y `updateManyById` lo lanza dentro de una transacción.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `update()`, `updateManyById()` o `updateByFilter()` | Prepara los valores y las claves foráneas |
| 2 |  | `update` y `updateByFilter` llaman a Prisma |
| 3 |  | Devuelve el registro o el recuento |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | `updateManyById` en una base de datos SQL | Escribe un `UPDATE` con `CASE` por grupo | Vuelve al paso 3 |
| A2 | 2 | `updateManyById` en MongoDB | Actualiza en transacciones de 100 | Vuelve al paso 3 |
| A3 | 1 | Falta `id` en `update()`, una clave que no es un campo en `updateManyById()` en SQL, o una condición que `updateByFilter()` no puede aplicar | Lanza un `Error` | Termina |
| A4 | 1 | Muchos registros con `updateManyById()` | Agrupa los elementos y elige según la base de datos | Sigue en A1 o A2 |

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

state "updateRecords" as updateRecords {
  state "Turno del desarrollador" as Request
  state method <<choice>>
  state "Actualización de Prisma" as Calls
  state store <<choice>>
  state "UPDATE con CASE" as Sql
  state "Transacciones de 100" as Mongo
  state "Devuelve registro o recuento" as Returned
  state "Error lanzado" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> method
  method -down[bold]-> Calls : update, updateByFilter
  method -down--> store : [muchos por id] A4
  method -down[dashed]-> Refused : error: [entrada no válida] A3
  Refused -down-> [*]
  store -down-> Sql : [SQL] A1
  store -down-> Mongo : [MongoDB] A2
  Calls -down[bold]-> Returned
  Sql -down-> Returned
  Mongo -down-> Returned
  Returned -down[bold]-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `Entidad` | entity | Cambios que aplicar | main, A1, A2, A3, A4 |
| `UpdateController` | control | Elige llamadas a Prisma o SQL | main, A1, A2, A3, A4 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Desarrollador" as Developer
participant BaseEntityBatch
participant BaseEntityHelpers
participant "Prisma" as Prisma
Developer -> BaseEntityBatch : updateManyById(items)
BaseEntityBatch -> BaseEntityHelpers : prepareUpdateList()
alt SQL
  loop cada grupo
    BaseEntityBatch -> BaseEntityHelpers : buildUpdateQuery()
    BaseEntityBatch -> Prisma : $executeRawUnsafe()
  end
else MongoDB
  BaseEntityBatch -> Prisma : $transaction(update...)
end
BaseEntityBatch --> Developer : número de actualizados
opt A3: entrada no válida
  BaseEntity --> Developer : error
end
@enduml
```

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `BaseEntity.update` | method | `src/core/base-entity.ts:560` | main, A1, A2, A3, A4 |
| `BaseEntity.updateByFilter` | method | `src/core/base-entity.ts:713` | main, A1, A2, A3, A4 |
| `BaseEntityBatch.updateManyById` | method | `src/core/base-entity-batch.ts:1642` | main, A1, A2, A3, A4 |
| `BaseEntityHelpers.buildUpdateQuery` | method | `src/core/base-entity-helpers.ts:378` | main, A1, A2, A3, A4 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `BaseEntity.update` | `src/core/base-entity.ts:560` | leído |
| `BaseEntity.updateByFilter` | `src/core/base-entity.ts:713` | leído |
| `BaseEntityBatch.updateManyById` | `src/core/base-entity-batch.ts:1642` | leído |
| `BaseEntityHelpers.buildUpdateQuery` | `src/core/base-entity-helpers.ts:378` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0051 | main, A1, A2, A3, A4 | `tests/base-entity.test.ts` | pasa con SQLite |
| TC-0052 | main, A1, A2, A3, A4 | `tests/integration/base-entity.integration.test.ts` | pasa con SQLite |
