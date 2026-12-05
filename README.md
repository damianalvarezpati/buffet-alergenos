# Web de alérgenos del buffet: guía para Copilot y para el equipo

## Qué es esto
Una web de una sola página para el buffet de desayuno. El cliente escanea un QR, marca sus alérgenos (SIN / CON), ve los productos con foto, abre la ficha de cada uno y monta "Mi desayuno" con el total nutricional. Funciona en 10 idiomas: ES, EN, DE, FR, IT, HE, RU, ZH, RO y CS.

## Archivos (no cambiar nombres)
| Archivo / carpeta | Qué es | ¿Se toca? |
|---|---|---|
| `productos.xlsx` | **La base de datos.** Productos, categorías y textos. | **SÍ, es lo único que se mantiene** |
| `fotos/` | Una foto por producto: `001.jpg`, `002.jpg`… (cuadrada, ~800 px) | Sí, al añadir productos |
| `index.html` | La web (diseño + lógica) | No (solo para cambios de diseño) |
| `lib/`, `tipos/`, `marca/` | Librería del Excel, tipografía Inter y logos | No |
| `correo/` | Correo de invitación (HTML) y sus imágenes | No |
| `.nojekyll` | Necesario para GitHub Pages | No |

## Reglas del Excel (pestaña `Productos`)
- `id`: 3 cifras, único. La foto se llama igual (`fotos/045.jpg`).
- `activo`: `SI` / `NO`. Con `NO`, el producto se oculta sin borrarlo.
- `verificado`: `SI` solo cuando cocina lo ha comprobado con la ficha del proveedor. Si pone `NO`, la ficha muestra "pendiente de verificación".
- `categoria`: una de las claves de la pestaña `Categorias`.
- Columnas de alérgenos (14): `X` = contiene · `T` = puede contener trazas · vacío = no contiene.
- `racion` + columnas nutricionales: valores **por ración**, no por 100 g.
- Columnas de dieta (3): `carne_o_pescado`, `cerdo` y `otro_origen_animal` (miel, gelatina…), con `SI` o `NO`. Con ellas y con los alérgenos la web calcula sola *Vegetariano*, *Vegano* y *Sin cerdo*. *Sin azúcar* sale de la columna `azucares`: 0,5 g o menos por 100 g. Están rellenadas como propuesta y **cocina debe revisarlas**.
- `nombre_xx` / `descripcion_xx`: si un idioma está vacío, se muestra el inglés.
- **No cambiar** los títulos de la fila 1 ni los nombres de las pestañas.

## Cómo publicar (GitHub Pages, gratis, sin instalar nada)
1. Crear una cuenta en github.com.
2. Crear un repositorio **público** llamado, por ejemplo, `buffet-alergenos`.
3. "Add file" → "Upload files" → arrastrar **todo el contenido** de esta carpeta (no la carpeta en sí) → "Commit changes".
4. Ir a Settings → Pages → Source: "Deploy from a branch" → Branch: `main` / `(root)` → Save.
5. En 1–2 minutos la web estará en `https://USUARIO.github.io/buffet-alergenos/`.
6. Generar el QR con esa dirección.

**Para actualizar:** subir el `productos.xlsx` nuevo (y las fotos nuevas) con "Upload files", que sustituye los archivos. En 1–2 minutos se ve el cambio.

> Importante: `index.html` no funciona con doble clic desde el ordenador, porque el navegador no deja leer el Excel. Para probarla en local, Copilot puede indicarte cómo arrancar un servidor (p. ej. `python -m http.server`).

---

## Prompts para Copilot (copiar y pegar)

**Añadir productos desde una lista**
> Tengo el archivo productos.xlsx de la web de alérgenos del buffet. Añade estos productos a la pestaña Productos siguiendo exactamente el formato de las filas existentes: id correlativo de 3 cifras, activo = SI, verificado = NO, la categoría que mejor encaje de la pestaña Categorias, alérgenos con X (contiene) o T (trazas), ración típica de buffet y valores nutricionales estimados por ración. Rellena nombre y descripción en los 10 idiomas (es, en, de, fr, it, he, ru, zh, ro, cs). Lista: [PEGAR LISTA]

**Traducir columnas vacías**
> En productos.xlsx, rellena todas las celdas vacías de las columnas nombre_xx y descripcion_xx traduciendo desde nombre_es / descripcion_es. Mantén un tono breve y propio de un menú de hotel. Hebreo en escritura hebrea, chino simplificado, rumano y checo con sus acentos.

**Volcar la ficha técnica de un proveedor**
> Te paso la ficha técnica del proveedor de [PRODUCTO]. Actualiza su fila en productos.xlsx: marca con X los alérgenos que contiene y con T los de "puede contener trazas", y calcula los valores nutricionales para la ración indicada en la columna racion (la ficha viene por 100 g). Pon verificado = SI.

**Revisar errores**
> Revisa productos.xlsx y dime: ids duplicados, filas sin categoría válida, alérgenos con valores distintos de X/T/vacío, productos sin foto en la carpeta fotos, y valores nutricionales incoherentes (p. ej. azúcares mayores que hidratos o saturadas mayores que grasas).

**Preparar fotos**
> Recorta estas fotos en cuadrado (centradas), redimensiónalas a 800×800, comprímelas a JPG de calidad 80 y renómbralas con el id de cada producto según productos.xlsx.

**Cambiar el nombre del hotel o la fecha**
> En productos.xlsx, pestaña Textos, pon "[NOMBRE]" en nombre_hotel para todos los idiomas y la fecha de hoy en fecha_actualizacion.

**Cambios de diseño (GitHub Copilot en VS Code)**
> En index.html, [cambio]. No modifiques la lectura de productos.xlsx ni los nombres de columnas.

---

## Checklist antes de poner el QR
- [ ] Todos los productos con `verificado = SI` (revisados por cocina con las fichas del proveedor).
- [ ] Nombre del hotel y fecha en la pestaña `Textos`.
- [ ] Aviso legal revisado por el responsable o por Central.
- [ ] Probado en iPhone y Android, en al menos 3 idiomas.
