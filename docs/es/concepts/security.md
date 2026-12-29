---
title: Seguridad
summary: Qué comprobar antes de que datos de un cliente lleguen a un filtro, una búsqueda o una escritura.
order: 5
---

La biblioteca no tiene noción de usuarios ni permisos. Ejecuta lo que se le pasa. Compruebe la entrada del cliente en su propio código.

## Las claves de los objetos nombran los campos que se escriben

Los nombres de campo que se pasan a las operaciones por lotes con SQL directo se comprueban contra el modelo y se escapan.

Se puede escribir cualquier campo del modelo. Construya cada objeto a partir de los campos que permite:

```ts
import { User } from './entities';

const body: Record<string, unknown> = { id: 1, name: 'Ada', unexpected: true };

await User.updateManyById([{ id: Number(body.id), name: String(body.name) }]);
```

## Las búsquedas pueden alcanzar cualquier campo

Una búsqueda nombra los campos por ruta, como `author.email`. Un cliente que envía el árbol de búsqueda puede filtrar por cualquier campo y relación del modelo, incluidos campos que usted nunca devuelve. Filtrar por un valor puede revelarlo.

Acepte solo los campos que enumere, o construya el árbol usted mismo a partir de unos pocos parámetros.

## Filtros que coinciden con todo

Las lecturas ignoran los valores vacíos. Si no queda nada, `findByFilter` devuelve todas las filas.

- En `findByFilter` y `countByFilter`, `''`, `undefined` y `[]` se ignoran. Un objeto anidado con un solo valor vacío se ignora entero. `null` es un valor, también dentro de un objeto anidado.
- `deleteByFilter` y `updateByFilter` nunca dejan fuera parte de `filter` ni de `search`. `''`, `0` y `false` se aplican como valores. `undefined`, una lista vacía, un objeto anidado vacío o una condición que no se puede aplicar lanzan un error.
- Un `filter` vacío sin `search` sigue coincidiendo con todas las filas.
- Un `like`, `startsWith` o `endsWith` vacío coincide con todos los valores que no son `null`, así que una escritura lo rechaza.

Compruebe los valores antes de borrar o actualizar.

> [!IMPORTANT]
> Antes de la 3.1.4, `deleteByFilter` y `updateByFilter` también ignoraban los valores vacíos, así que podían actuar sobre todas las filas.

## Errores y registros

La biblioteca escribe los errores en `console.error` con el mensaje de la base de datos. Esos mensajes pueden contener nombres de tablas y columnas. No los envíe a los clientes.
