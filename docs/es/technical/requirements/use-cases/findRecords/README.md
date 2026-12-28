---
id: UC-003
name: findRecords
title: Buscar registros
actor: Developer
package: Reading
status: draft
origin: code
sourceOfTruth: code
requirement: RF-003
layout: single
includes: 
extends: 
entryPoints: anyOf, allOf
interface: api
---

# UC-003 Buscar registros

Objetivo: Leer y contar registros por filtro y árbol de búsqueda.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Lectura |

## Precondiciones

- La biblioteca está configurada.

## Postcondiciones

- Éxito: Devuelve registros, un registro, `null`, una página o un recuento.
- Fallo: El error de Prisma llega a quien llama.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `findByFilter(filter, options)` | Construye el árbol de inclusión y la cláusula `where` |
| 2 |  | Ejecuta la consulta, y un recuento si se pide una página |
| 3 |  | Devuelve la forma pedida |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 2 | La cláusula `where` es solo un `OR` | Lee todas las coincidencias, ordena y corta en memoria | Vuelve al paso 3 |
| A2 | 2 | Una lista `in` o `notIn` con más de 10 000 valores se puede dividir | Ejecuta una consulta por parte, combina los resultados y los ordena y pagina en memoria | Vuelve al paso 3 |
| A3 | 2 | La base de datos rechaza la consulta | Lanza el error de Prisma | Termina |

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

state "findRecords" as findRecords {
  state "Turno del desarrollador" as Request
  state kind <<choice>>
  state "Pagina la base de datos" as Paged
  state "Ordena en memoria" as Memory
  state "Una consulta por parte" as Chunked
  state "Registros devueltos" as Returned
  state "Error de Prisma lanzado" as Failed

  [*] -down[bold]-> Request
  Request -down[bold]-> kind : findByFilter
  kind -down[bold]-> Paged : [resto]
  kind -down--> Memory : [solo OR] A1
  kind -down-> Chunked : [lista larga] A2
  Paged -down[bold]-> Returned
  Memory -down-> Returned
  Chunked -down-> Returned
  Paged -down[dashed]-> Failed : error: [rechazada] A3
  Failed -down-> [*]
  Returned -down[bold]-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `ArbolBusqueda` | entity | Condiciones unidas con `and`, `or` y `not` | main, A1, A2, A3 |
| `DescripcionModelo` | entity | Campos y relaciones del modelo | main, A1, A2, A3 |
| `QueryController` | control | Convierte la petición en consultas | main, A1, A2, A3 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
participant "Desarrollador" as Developer
participant BaseEntity
participant BaseEntityQuery
participant SearchResolver
participant "Prisma" as Prisma
Developer -> BaseEntity : findByFilter()
BaseEntity -> BaseEntityQuery : findByFilter()
BaseEntityQuery -> SearchResolver : merge()
SearchResolver --> BaseEntityQuery : where
alt in o notIn larga
  loop A2
    BaseEntityQuery -> Prisma : findMany(chunk)
  end
  BaseEntityQuery -> BaseEntityQuery : sortResults()
else where es solo un OR
  BaseEntityQuery -> Prisma : findMany({ OR })
  BaseEntityQuery -> BaseEntityQuery : sortResults()
else
  BaseEntityQuery -> Prisma : findMany(take, skip)
  BaseEntityQuery -> Prisma : count(where)
end
BaseEntityQuery --> Developer : registros o página
opt A3: la base de datos rechaza la consulta
  BaseEntityQuery --> Developer : error
end
@enduml
```

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `BaseEntity.findByFilter` | method | `src/core/base-entity.ts:129` | main, A1, A2, A3 |
| `BaseEntity.countByFilter` | method | `src/core/base-entity.ts:150` | main, A1, A2, A3 |
| `BaseEntityQuery.findByFilter` | method | `src/core/base-entity-query.ts:47` | main, A1, A2, A3 |
| `SearchResolver.resolve` | method | `src/core/search-resolver.ts:65` | main, A1, A2, A3 |
| `ModelUtils.getIncludesTree` | method | `src/core/model-utils.ts:392` | main, A1, A2, A3 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `BaseEntity.findByFilter` | `src/core/base-entity.ts:129` | leído |
| `BaseEntity.countByFilter` | `src/core/base-entity.ts:150` | leído |
| `BaseEntityQuery.findByFilter` | `src/core/base-entity-query.ts:47` | leído |
| `SearchResolver.resolve` | `src/core/search-resolver.ts:65` | leído |
| `ModelUtils.getIncludesTree` | `src/core/model-utils.ts:392` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0031 | main, A1, A2, A3 | `tests/search-resolver.test.ts` | pasa con SQLite |
| TC-0032 | main, A1, A2, A3 | `tests/integration/search-tree.integration.test.ts` | pasa con SQLite |
| TC-0033 | main, A1, A2, A3 | `tests/integration/null-filter.integration.test.ts` | pasa con SQLite |
