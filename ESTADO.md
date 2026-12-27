# Estado · Alérgenos (actualizado 2026-12-18)

## Qué hay
- **Web antigua** (raíz del repo, rama `main`): carta de Berlín en GitHub Pages leyendo `productos.xlsx`. Sigue igual, sin tocar.
- **Plataforma nueva** (`plataforma/`, rama `plataforma`): https://alergenos.vercel.app
  - Next.js 16 + Neon Postgres (Frankfurt) + Vercel Blob (fotos). Proyecto Vercel «alergenos».
  - Panel de administración en `/admin`: ingredientes, platos (alérgenos y valores calculados), menús, hoteles (carta + QR), importar Excel/fotos, categorías, usuarios e historial.
  - Panel de cada hotel en `/hotel`: su carta, ocultar productos compartidos, extras propios, sus usuarios.
  - Carta pública de cada hotel: `/h/<hotel>` (la misma carta de siempre, datos desde la base). QR en `/api/qr/<hotel>`.
- Datos cargados: Catalonia Berlin Mitte, 150 productos y 82 fotos (código `BER-…`), comprobado igual que el Excel.
- **Transgourmet** (18-12): 677 artículos de comida del Excel LMIV de la cuenta V8008691 (código `TG-<nº artículo>`), con alérgenos, trazas, ingredientes, valores por 100 g/ml y 637 fotos. 26 familias en `extra.familia` (filtro «Familia» en Ingredientes). 4 con aviso «faltan datos de alérgenos» (filtro «Avisos»). 40 fotos no se pudieron bajar (el servidor de Transgourmet corta esos archivos). Sin enlazar aún con los productos `BER-`.

## Accesos
- Administrador: damianalvarezpati@gmail.com · contraseña en el Llavero, «Alérgenos · administrador».
- Correo de la web (recuperar contraseña): sale por Gmail desde berlinmitterest@gmail.com; datos SMTP_* en Vercel (27-12). Gmail lo metió en spam la primera vez.
- Credenciales técnicas en `plataforma/.env.local` (no está en git); las mismas en Vercel.

## Reglas
- Lo importado o actualizado por Excel entra **sin verificar**. Solo quien tenga «Puede verificar» marca verificado.
- Cambiar alérgenos o valores de un ingrediente le quita la verificación.
- Cambiar la dirección de un hotel rompe sus QR ya impresos (la web avisa).

## Falta / siguiente paso
0. **Enlazar** los productos de Berlín (`BER-`) con su artículo de Transgourmet y que cocina verifique.
1. **Traducción automática** en producción: necesita `ANTHROPIC_API_KEY` en Vercel (pendiente de que Damian diga si se usa su clave). Sin ella, el botón «Traducir» da aviso y se escribe a mano.
2. Dar de alta los demás hoteles y sus menús (importar el Excel de cada uno o asignar menús existentes).
3. Pasar Berlín de GitHub Pages a la nueva carta: cambiar el QR a https://alergenos.vercel.app/h/berlin-mitte.
4. Dominio propio (opcional) y fusionar la rama `plataforma` en `main` cuando se dé por buena.

## Cómo trabajar
- Local: `npm --prefix plataforma run dev -- -p 3080` · pruebas: `npm --prefix plataforma test`.
- Publicar: `cd plataforma && npx vercel deploy --prod`.
- Recarga del Excel de Berlín: `npm --prefix plataforma run cargar:berlin`.
- Recarga de Transgourmet (nuevo Excel LMIV): `npm --prefix plataforma run cargar:transgourmet -- <archivo.XLS>`. Actualiza sin duplicar y no toca lo verificado.
