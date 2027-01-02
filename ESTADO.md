# Estado · Alérgenos (actualizado 2027-01-02)

## Qué hay
- **Web antigua** (rama `main`, GitHub Pages, lee `productos.xlsx`): sin tocar.
- **Plataforma** (`plataforma/`, rama `plataforma`): https://alergenos.vercel.app · Next.js 16 + Neon (Frankfurt) + Vercel Blob. Proyecto Vercel «alergenos».
  - `/admin` (central): ingredientes, platos, menús, hoteles (ficha con pestañas: Carta · Creado por el hotel · QR y cartas · Menús · Personas · Datos), importar, usuarios con perfiles, historial.
  - `/hotel`: Mi carta (ocultar/mostrar con Deshacer) · Mis productos (producto, plato o menú propio, formulario por bloques) · QR (tarjeta para imprimir: PDF A6, 4 en A4, PNG) · Personas (solo si la central le deja invitar).
  - `/admin/validar` (2-1, pedido de Damián): productos importados uno a uno, deslizando. Importan nombre, fabricante, alérgenos, valores nutricionales y foto (el formato solo se enseña). «No vale» dice qué dato falta o está mal, o descarta el producto entero. Tabla `validaciones`.
  - Carta pública `/h/<dirección>`; un hotel puede tener **varias cartas**, cada una con su dirección, su QR y sus menús.
- Datos: Berlin Mitte 150 productos (`BER-…`); Transgourmet 677 artículos (`TG-…`, 18-12), aún sin enlazar con los `BER-`.

## Permisos (decidido 2026-12-27/28, encargo de Damián)
- **La central manda**: ve todo y decide qué recibe cada hotel. Un hotel solo ve lo suyo + lo que la central le pone en sus menús; nunca nada de otro hotel.
- Lo de la central **no se toca** desde el hotel: solo se oculta. La central puede dar permiso de edición por elemento («Hoteles que pueden editarlo»).
- La central puede **ver el panel como el hotel** y **pasar a la central** lo que creó un hotel (el hotel conserva permiso para editarlo).
- Nadie da acceso salvo la central; ella puede marcar a alguien «Puede invitar», con **tope por hotel** (3 por defecto). Nadie da un perfil por encima del suyo.

| Acción | Central | Responsable | Cocina | Consulta |
|---|---|---|---|---|
| Ver carta y fichas | sí | sí | sí | sí |
| Ocultar o mostrar | sí | sí | sí | no |
| Crear y editar lo propio | sí | sí | no | no |
| Verificar lo propio | sí | sí | no | no |
| Logo y textos de portada | sí | sí | no | no |
| Editar algo de la central | sí | con permiso por elemento | no | no |
| Dar acceso a personas | sí | con «Puede invitar», hasta el tope | no | no |
| Menús, cartas y QR del hotel | sí | no | no | no |

- **Tarjeta QR (28-12, pedido de Damián):** más comercial pero sobria. Logo pequeño arriba (una sola vez, sin nombre abajo), titular que invita, QR, fila de iconos de alérgenos de colores + hoja de vegano, «Escanea y elige». Tres titulares a elegir en la pantalla QR; por defecto «¿Qué lleva tu desayuno?».
- **Fotos (28-12, pedido de Damián):** envasados con foto de Transgourmet recortada sobre blanco (mismo modelo IS-Net que F&B Tools) solo si es el MISMO producto: siropes arce/fresa/caramelo, Nutella, kétchup, mayonesa, soja, Tabasco, Nesquik, Froot Loops. Se quedan las fotos de Damián en chocolate, agave, crema de cacahuete, chile dulce y avena (Transgourmet tiene otra marca). No se tocan galletas, croissants, mermeladas, tomate, embutidos ni ensaladas. Cafés: fotos de archivo de Unsplash (licencia libre comercial). Tés: los 15 son la línea **Teavelope** de Ronnefeldt (bolsita con etiqueta de color, foto de su web); Tés (28-12, Damián): la carta tiene SOLO estos 14, con su nombre de marca sin traducir y el tipo de té como subtítulo en los 10 idiomas: English Breakfast, Darjeeling Summer Gold, Royal Assam, Earl Grey, Masala Chai, Morgentau, Green Dragon, Mint & Fresh, Fruity Camomile, Bergkräuter, Lemon Fresh, Ginger & Lemon, Rooibos Cream Orange, Winter Harmony. Foto de taza + caja de Joy of Tea (Green Dragon sin foto: no está en Joy of Tea). Ingredientes y nutrición por 100 ml sacados de ronnefeldt.com; cafeína en `extra.cafeina` (sí en los de té negro/verde, no en infusiones), deducida de los ingredientes porque la web no lo dice. El 27 (Lemon Sky) quitado de la carta (menu_items.activo=false). Copia de antes en claudedocs/tes-antes-2026-12-28.json.
- **Pendiente de Damián:** otras restricciones fuera de los 14 de la UE (cafeína primero). Ver propuesta en la conversación del 28-12.

## Accesos
- Administrador: damianalvarezpati@gmail.com (contraseña en el Llavero, «Alérgenos · administrador»). Hotel: «D Alvarez», perfil Responsable.
- Correo de la web: Gmail berlinmitterest@gmail.com (SMTP_* en Vercel). Credenciales en `plataforma/.env.local` (fuera de git).
- Copia de la base antes de añadir permisos y cartas (migración 0001, solo añade): `~/Developer/copias-seguridad/alergenos/neon-2026-12-27.json`.

## Falta / siguiente paso
1. Enlazar los `BER-` con su artículo de Transgourmet y que cocina verifique.
2. Traducción automática: falta `ANTHROPIC_API_KEY` en Vercel (decide Damián).
3. Dar de alta los demás hoteles; pasar Berlín de GitHub Pages a la nueva carta (QR nuevo).

## Cómo trabajar
- Local: `npm --prefix plataforma run dev -- -p 3080` · pruebas: `npm --prefix plataforma test` (16, incluidas las de permisos).
- Publicar: `cd plataforma && npx vercel deploy --prod`.

- **Fotos, tanda 3 (28-12, Damián):** tortilla francesa (antes salía española); cafés de lado, no desde arriba. Starbucks descartado por derechos: se usan fotos libres de Unsplash. Recortadas sobre blanco: avena Alpro, crema de cacahuete y agave. Chile dulce con la foto de Transgourmet (583). Foto genérica en las 41 que no tenían (Unsplash o Transgourmet); 51 fotos cambiadas en total. Quedan sin foto el bizcocho mármol (no había ninguna buena) y el descafeinado soluble (sobres, se deja como estaba). Fuentes en claudedocs/fotos-fuentes-tanda3-2026-12-28.json; fotos anteriores en fotos-antes-2026-12-28.json.
- **Norma de Damián (28-12):** el proyecto es una base maestra de productos (foto de archivo, nutrición, alérgenos, de la fuente del fabricante) que se asigna a los hoteles. El hotel cambia lo que se muestra (nombre, subtítulo, foto de presentación) sin tocar el producto original. Falta en el programa: `menu_items` ya guarda nombre y subtítulo del hotel, pero no foto propia; hoy la foto solo vive en `articulos.foto_url` (la maestra). Pendiente de su sí: añadir la foto de presentación por hotel.
