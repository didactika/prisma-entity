---
id: REQ
status: draft
origin: requirements
sourceOfTruth: model
---

# Requisitos

- [Visión](./vision.md)
- [Actores](./actors.md)
- [Catálogo de requisitos](./requirements.md)

## Casos de uso

<!-- use-cases:start -->

8 casos de uso, 1 actor.

| ID | Caso de uso | Actor | Paquete | Requisito | Análisis | Diseño | Implementación | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC-001 | [Configurar la biblioteca](./use-cases/configureLibrary/README.md) | Desarrollador | Puesta en marcha | RF-001 | [análisis](./use-cases/configureLibrary/README.md#análisis) | [diseño](./use-cases/configureLibrary/README.md#diseño) | [implementación](./use-cases/configureLibrary/README.md#implementación) | borrador |
| UC-002 | [Definir una entidad](./use-cases/defineEntity/README.md) | Desarrollador | Puesta en marcha | RF-002 | [análisis](./use-cases/defineEntity/README.md#análisis) | [diseño](./use-cases/defineEntity/README.md#diseño) | [implementación](./use-cases/defineEntity/README.md#implementación) | borrador |
| UC-003 | [Buscar registros](./use-cases/findRecords/README.md) | Desarrollador | Lectura | RF-003 | [análisis](./use-cases/findRecords/README.md#análisis) | [diseño](./use-cases/findRecords/README.md#diseño) | [implementación](./use-cases/findRecords/README.md#implementación) | borrador |
| UC-004 | [Crear registros](./use-cases/createRecords/README.md) | Desarrollador | Escritura | RF-004 | [análisis](./use-cases/createRecords/README.md#análisis) | [diseño](./use-cases/createRecords/README.md#diseño) | [implementación](./use-cases/createRecords/README.md#implementación) | borrador |
| UC-005 | [Actualizar registros](./use-cases/updateRecords/README.md) | Desarrollador | Escritura | RF-005 | [análisis](./use-cases/updateRecords/README.md#análisis) | [diseño](./use-cases/updateRecords/README.md#diseño) | [implementación](./use-cases/updateRecords/README.md#implementación) | borrador |
| UC-006 | [Hacer upsert de registros](./use-cases/upsertRecords/README.md) | Desarrollador | Escritura | RF-006 | [análisis](./use-cases/upsertRecords/README.md#análisis) | [diseño](./use-cases/upsertRecords/README.md#diseño) | [implementación](./use-cases/upsertRecords/README.md#implementación) | borrador |
| UC-007 | [Borrar registros](./use-cases/deleteRecords/README.md) | Desarrollador | Escritura | RF-007 | [análisis](./use-cases/deleteRecords/README.md#análisis) | [diseño](./use-cases/deleteRecords/README.md#diseño) | [implementación](./use-cases/deleteRecords/README.md#implementación) | borrador |
| UC-008 | [Ejecutar operaciones de forma atómica](./use-cases/runAtomicOperations/README.md) | Desarrollador | Transacciones | RF-008 | [análisis](./use-cases/runAtomicOperations/README.md#análisis) | [diseño](./use-cases/runAtomicOperations/README.md#diseño) | [implementación](./use-cases/runAtomicOperations/README.md#implementación) | borrador |

### Diagrama de casos de uso

![Casos de uso](./use-case-overview.svg)

<!-- use-cases:end -->

El índice se genera a partir de las fichas de los casos de uso con `index`. Cada ficha es un fichero con sus flujos, diagramas, análisis, diseño, código y pruebas.
