# Documentación técnica

Para quien modifica la biblioteca. Las guías explican cómo usarla.

## Partes

![Partes de la biblioteca y sus dependencias principales](./components.svg)

## Dónde cambiar cada comportamiento

| Archivo en `src/core` | Se ocupa de |
| --- | --- |
| `config.ts` | Cliente, opciones, tamaño del pool, concurrencia |
| `base-entity.ts` | Métodos públicos de una entidad |
| `base-entity-query.ts` | Buscar, contar, borrar y actualizar por filtro |
| `search-resolver.ts` | De árbol de búsqueda a `where` de Prisma |
| `base-entity-batch.ts` | Escrituras por lotes y sus relaciones |
| `upsert-utils.ts` | SQL del upsert de cada base de datos |
| `data-utils.ts` | Valores de relaciones y enlaces |
| `model-utils.ts` | Descripción del modelo, restricciones, árboles de inclusión |
| `transaction-context.ts` | Transacción compartida por el contexto asíncrono |

## Contenido

- [Requisitos y casos de uso](./requirements/README.md)
- [Modelo de dominio](./domain/README.md) y [glosario](./domain/glossary.md)
- [Trazabilidad](./quality/traceability.csv) y [preguntas abiertas](./quality/open-questions.md)
