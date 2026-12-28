---
id: UC-008
name: runAtomicOperations
title: Ejecutar operaciones de forma atómica
actor: Developer
package: Transactions
status: draft
origin: code
sourceOfTruth: code
requirement: RF-008
layout: single
includes: 
extends: 
entryPoints: runTransaction, getActiveTransaction, isInTransaction
interface: api
---

# UC-008 Ejecutar operaciones de forma atómica

Objetivo: Guardar varias operaciones juntas o ninguna.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Transacciones |

## Precondiciones

- No hay ninguna transacción activa.

## Postcondiciones

- Éxito: Las escrituras se confirman y se devuelve el valor de la función.
- Fallo: Un error lanzado por la función deshace los cambios.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `runTransaction(fn, options)` | Abre una transacción interactiva y guarda su cliente en el contexto asíncrono |
| 2 | Llama a métodos de entidades dentro de `fn` | Usa el cliente de la transacción |
| 3 |  | Confirma |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | `fn` lanza un error | Deshace los cambios y vuelve a lanzarlo | Termina |
| A2 | 1 | Ya hay una transacción activa | Lanza un `Error` | Termina |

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

state "runAtomicOperations" as runAtomicOperations {
  state "Turno del desarrollador" as Request
  state active <<choice>>
  state "Transacción abierta" as Open
  state outcome <<choice>>
  state "Confirmada" as Committed
  state "Deshecha" as RolledBack
  state "Error lanzado" as Refused

  [*] -down[bold]-> Request
  Request -down[bold]-> active : runTransaction
  active -down[bold]-> Open : [ninguna activa]
  active -down[dashed]--> Refused : error: [anidada] A2
  Refused -down-> [*]
  Open -down[bold]-> outcome : fn
  outcome -down[bold]-> Committed : [devuelve]
  outcome -down[dashed]--> RolledBack : error: [lanza] A1
  Committed -down[bold]-> [*]
  RolledBack -down-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `Transaccion` | entity | Cliente ligado a una transacción | main, A1, A2 |
| `TransactionController` | control | La abre y la comparte | main, A1, A2 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Desarrollador" as Developer
participant runTransaction
participant "Prisma" as Prisma
participant BaseEntity
Developer -> runTransaction : runTransaction(fn)
runTransaction -> Prisma : $transaction(callback)
Prisma -> Developer : fn(tx)
Developer -> BaseEntity : create()
BaseEntity -> Prisma : tx.model.create()
alt fn lanza un error
  Prisma --> Developer : deshacer y error
else
  Prisma --> Developer : confirmar y resultado
end
@enduml
```

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `runTransaction` | function | `src/core/transaction-context.ts:96` | main, A1, A2 |
| `resolveModel` | function | `src/core/utils/transaction-utils.ts:45` | main, A1, A2 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `runTransaction` | `src/core/transaction-context.ts:96` | leído |
| `resolveModel` | `src/core/utils/transaction-utils.ts:45` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0081 | main, A1, A2 | `tests/transaction.test.ts` | pasa con SQLite |
