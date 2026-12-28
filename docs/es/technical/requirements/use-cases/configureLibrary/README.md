---
id: UC-001
name: configureLibrary
title: Configurar la biblioteca
actor: Developer
package: Setup
status: draft
origin: code
sourceOfTruth: code
requirement: RF-001
layout: single
includes: 
extends: 
entryPoints: configurePrisma, getPrismaInstance, isPrismaConfigured, resetPrismaConfiguration, getConnectionPoolSize, getMaxConcurrency, isParallelEnabled
interface: api
---

# UC-001 Configurar la biblioteca

Objetivo: Entregar a la biblioteca el cliente de Prisma y las opciones con las que trabaja.

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Puesta en marcha |

## Precondiciones

- Existe un cliente de Prisma generado.

## Postcondiciones

- Éxito: Las operaciones siguientes usan el cliente y las opciones.
- Fallo: La configuración no cambia.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `configurePrisma(prisma, config)` | Valida las opciones y las combina con las globales |
| 2 |  | Guarda el cliente, olvida el proveedor detectado y crea el limitador de ritmo |

## Flujos alternativos

| ID | Empieza en el paso | Condición | Comportamiento | Termina |
| --- | --- | --- | --- | --- |
| A1 | 1 | Falta el cliente o una opción no es válida | Lanza un `Error` | Termina |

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

state "configureLibrary" as configureLibrary {
  state "Sin configurar" as Unconfigured
  state valid <<choice>>
  state "Configurada" as Configured
  state "Error lanzado" as Refused

  [*] -down[bold]-> Unconfigured
  Unconfigured -down[bold]-> valid : configurePrisma
  valid -down[bold]-> Configured : [válido]
  valid -down[dashed]-> Refused : error: [opciones no válidas] A1
  Refused -down-> [*]
  Configured -up-> Unconfigured : reset
  Configured -down[bold]-> [*]
}

@enduml
```

## Análisis

| Clase | Estereotipo | Atiende | Flujos |
| --- | --- | --- | --- |
| `PrismaConfig` | entity | Opciones de la biblioteca | main, A1 |
| `ConfigurationApi` | boundary | `configurePrisma` y funciones asociadas | main, A1 |

## Diseño

| Elemento | Tipo | Código | Flujos |
| --- | --- | --- | --- |
| `configurePrisma` | function | `src/core/config.ts:141` | main, A1 |
| `getConnectionPoolSize` | function | `src/core/config.ts:281` | main, A1 |
| `createRateLimiter` | function | `src/core/rate-limiter.ts:190` | main, A1 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `configurePrisma` | `src/core/config.ts:141` | leído |
| `getConnectionPoolSize` | `src/core/config.ts:281` | leído |
| `createRateLimiter` | `src/core/rate-limiter.ts:190` | leído |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-0011 | main, A1 | `tests/config.test.ts` | pasa con SQLite |
