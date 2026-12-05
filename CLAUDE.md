# Web de alérgenos del buffet · Catalonia Berlin Mitte

Instrucciones para Claude en el ordenador de Damián Álvarez (Windows). Responde siempre en español.

## Qué es
Web estática de una sola página para el desayuno buffet del hotel Catalonia Berlin Mitte. El cliente escanea un QR, filtra los productos SIN o CON alérgenos (los 14 de la UE), abre la ficha de cada producto y monta "Mi desayuno" con el total nutricional. Está en 10 idiomas: es, en, de, fr, it, he, ru, zh, ro y cs.

- Web publicada (GitHub Pages): https://damianalvarezpati.github.io/buffet-alergenos/
- El QR de `correo/qr.png` y `correo/qr-grande.png` apunta a esa dirección.

## Estructura
| Ruta | Qué es |
|---|---|
| `index.html` | La web: diseño y lógica. Lee `productos.xlsx` al abrirse. |
| `productos.xlsx` | **La base de datos.** Pestañas Productos, Categorias, Textos e Instrucciones. |
| `fotos/NNN.jpg` | Una foto por producto, con el `id` de 3 cifras. Cuadrada, unos 720 px, JPG de calidad ~76. |
| `marca/` | Logos de Catalonia Berlin Mitte (negro y blanco, horizontal y vertical). |
| `tipos/` | Tipografía Inter (marca Catalonia). |
| `lib/` | Librería SheetJS para leer el Excel en el navegador. |
| `correo/` | Correo de invitación: `invitacion.html` y sus imágenes, más `invitacion.png` (el correo como imagen). |
| `herramientas/` | Script de correo para Outlook y los generadores originales del Excel. |
| `README.md` | Guía para el equipo: reglas del Excel y prompts. |

## Tarea pendiente: enviar el correo
Damián quiere recibir en su correo del trabajo:
1. El **correo de invitación** (`correo/invitacion.html`), que luego reenviará a compañeros y jefes.
2. El **Excel** `productos.xlsx` adjunto.

Pasos:
1. **Pregunta a Damián su dirección de correo del trabajo** si no la sabes. No la inventes.
2. **Comprueba que la web está en línea**, porque las imágenes del correo se cargan desde ella: abre https://damianalvarezpati.github.io/buffet-alergenos/correo/capturas.jpg.
   - Si da 404, GitHub Pages no está activo. Actívalo con `gh api -X POST repos/damianalvarezpati/buffet-alergenos/pages -f "source[branch]=main" -f "source[path]=/"` o pide a Damián que lo haga en Settings → Pages → Branch: main → Save.
   - Espera 1 o 2 minutos y vuelve a comprobarlo.
3. Crea el correo en Outlook:
   `powershell -ExecutionPolicy Bypass -File herramientas\enviar-correo.ps1 -Para "<su correo>"`
   - Por defecto **abre un borrador** con el Excel y el QR adjuntos, para que Damián lo revise y lo envíe él.
   - Usa `-Enviar` solo si Damián te pide expresamente que lo envíes sin revisarlo.
   - Si Outlook clásico no está instalado (el nuevo Outlook no admite COM), dile a Damián que abra `correo/invitacion.html` en el navegador, copie todo con Ctrl+A y Ctrl+C, lo pegue en un correo nuevo y adjunte el Excel.

## Reglas al editar
- **`productos.xlsx` es la fuente de verdad.** Edítalo con openpyxl, manteniendo los títulos de la fila 1 y los nombres de las pestañas. No lo regeneres con `herramientas/generar_excel.py`, porque ese script crea un Excel nuevo desde cero (`productos-generado.xlsx`) y perdería los cambios hechos a mano.
- **Alérgenos:** `X` = contiene, `T` = trazas, vacío = no contiene. Los valores nutricionales van **por ración**, la de la columna `racion`.
- **Dietas:** columnas `carne_o_pescado`, `cerdo` y `otro_origen_animal` (SI/NO). Vegetariano, vegano y sin cerdo se calculan con ellas y con los alérgenos; *sin azúcar*, con `azucares` (≤ 0,5 g por 100 g).
- **`verificado = NO`** hasta que cocina lo confirme con la ficha del proveedor. No pongas `SI` por tu cuenta.
- **Productos nuevos:** usa el siguiente `id` libre, `activo = SI`, nombre y descripción en los 10 idiomas, y la foto en `fotos/<id>.jpg`.
- **Huecos de reserva:** las filas con `activo = NO` son reservas (panecillos especiales, galletas de temporada, etc.). Para usar una, cámbiale el nombre y ponla en `SI`.
- **Marca Catalonia:** Inter (titulares en Light y destacados en Semibold, en mayúsculas). Colores: Light Catalonia #F7F5F0, Dark Catalonia #1F2022, Blue Day #1E71E3 (solo como acento) y Blue Night #183459. No metas otras tipografías ni colores llamativos.
- **Para probar en local**, ejecuta `python -m http.server` en la carpeta y abre http://localhost:8000. Con doble clic en `index.html` no carga el Excel.
- **Publicar** es hacer commit y push a `main`. GitHub Pages se actualiza en 1 o 2 minutos.

## Pendiente de confirmar con el hotel
- Los 15 tés Ronnefeldt reales. Ahora hay 15 provisionales.
- Los ml de leche de cada café: cappuccino y latte están estimados.
- Fotos que faltan: plátano, sandía, melón, uvas, quesos de corte, bizcochos, tartas, yogures, tés y cafés.
- Validación de cocina de todos los alérgenos y valores, sobre todo de los productos caseros.
- Revisión de las traducciones al rumano y al checo por un hablante nativo.
