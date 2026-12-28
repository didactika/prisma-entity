---
id: DOM
status: draft
origin: code
sourceOfTruth: code
---

# Modelo de dominio

Los términos se definen en el [glosario](./glossary.md).

![Modelo de dominio](./domain-model.svg)

## Reglas de negocio

| ID | Regla | Entidades | Fuente |
| --- | --- | --- | --- |
| RN-001 | En una lectura, un valor de filtro vacío no añade ninguna condición | ArbolBusqueda | `src/core/search-utils.ts:77` |
| RN-002 | Un upsert compara por las restricciones únicas del modelo | Entidad, DescripcionModelo | `src/core/model-utils.ts:498` |
| RN-003 | Las transacciones no se anidan | Transaccion | `src/core/transaction-context.ts:101` |
| RN-004 | Un borrado o una actualización por filtro nunca deja fuera una condición: la aplica o lanza un error | ArbolBusqueda | `src/core/search-utils.ts:101` |
