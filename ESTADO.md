# Estado · Alérgenos (actualizado 2026-12-28)

## Qué hay
- **Web antigua** (rama `main`, GitHub Pages, lee `productos.xlsx`): sin tocar.
- **Plataforma** (`plataforma/`, rama `plataforma`): https://alergenos.vercel.app · Next.js 16 + Neon (Frankfurt) + Vercel Blob. Proyecto Vercel «alergenos».
  - `/admin` (central): ingredientes, platos, menús, hoteles (ficha con pestañas: Carta · Creado por el hotel · QR y cartas · Menús · Personas · Datos), importar, usuarios con perfiles, historial.
  - `/hotel`: Mi carta (ocultar/mostrar con Deshacer) · Mis productos (producto, plato o menú propio, formulario por bloques) · QR (tarjeta para imprimir: PDF A6, 4 en A4, PNG) · Personas (solo si la central le deja invitar).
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
- **Fotos (28-12, pedido de Damián):** envasados con foto de Transgourmet recortada sobre blanco (mismo modelo IS-Net que F&B Tools) solo si es el MISMO producto: siropes arce/fresa/caramelo, Nutella, kétchup, mayonesa, soja, Tabasco, Nesquik, Froot Loops. Se quedan las fotos de Damián en chocolate, agave, crema de cacahuete, chile dulce y avena (Transgourmet tiene otra marca). No se tocan galletas, croissants, mermeladas, tomate, embutidos ni ensaladas. Cafés: fotos de archivo de Unsplash (licencia libre comercial). Tés: los 15 son la línea **Teavelope** de Ronnefeldt (bolsita con etiqueta de color, foto de su web); Tés con taza (28-12, Damián): los 7 que existen en Joy of Tea (English Breakfast, Earl Grey, Darjeeling, Assam, Morgentau, menta → Mint & Fresh, manzanilla → Fruity Camomile) llevan su foto de taza + caja; los otros 8 solo están en Teavelope, que no tiene foto de taza, y siguen con la bolsita. Correcciones de Damián (28-12, tarde): Froot Loops sin foto (la de la caja, no); sirope de chocolate con la foto de Transgourmet que ya estaba en la base; genéricas de Unsplash sin marca para uvas, brie, Bavaria Blu, bretzel, botella de leche, huevo frito, tortilla francesa, pancakes y cacao (Nesquik, se ve el polvo). Yogures, quark y bircher: las fotos las hará Damián. Dirección anterior de cada foto en `claudedocs/fotos-antes-2026-12-28.json` para deshacer.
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
