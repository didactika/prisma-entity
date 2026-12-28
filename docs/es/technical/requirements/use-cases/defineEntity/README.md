---
id: UC-002
name: defineEntity
title: Definir una entidad
actor: Developer
package: Setup
status: draft
origin: code
sourceOfTruth: code
requirement: RF-002
layout: single
includes: 
extends: 
entryPoints: Property
interface: api
---

# UC-002 Definir una entidad

Objetivo: Declarar la clase que representa un modelo de Prisma.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Puesta en marcha |

## Precondiciones

- El modelo está en el cliente generado.

## Postcondiciones

- Éxito: Las instancias contienen los valores pasados al constructor.
- Fallo: Un campo declarado sin `declare` puede perder su valor.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Extiende `BaseEntity` y asigna `static model` |  |
| 2 | Declara las propiedades con `@Property()` | Define un getter y un setter sobre un campo con `_` |
| 3 | Construye una instancia a partir de datos | Asigna cada clave a la propiedad o a su campo privado |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 3 | La clase tiene su propio getter o setter | Escribe el campo privado sin ejecutar el setter | Termina |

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

state "defineEntity" as defineEntity {
  state "Clase declarada" as Declared
  state setter <<choice>>
  state "Asignado por la propiedad" as Property
  state "Campo privado escrito" as Field
  state "Instancia lista" as Ready

  [*] -down[bold]-> Declared
  Declared -down[bold]-> setter : new
  setter -down[bold]-> Property : [setter generado]
  setter -down-> Field : [setter propio] A1
  Property -down[bold]-> Ready
  Field -down-> Ready
  Ready -down[bold]-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `Entidad` | entity | Valores de un registro | main, A1 |

## Diseño

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `BaseEntity.initializeProperties` | method | `src/core/base-entity.ts:52` | main, A1 |
| `Property` | decorator | `src/core/decorators/property.decorator.ts:24` | main, A1 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `BaseEntity.initializeProperties` | `src/core/base-entity.ts:52` | leído |
| `Property` | `src/core/decorators/property.decorator.ts:24` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0021 | main, A1 | `tests/property-decorator.test.ts` | pasa con SQLite |
| TC-0022 | main, A1 | `tests/base-entity.test.ts` | pasa con SQLite |
