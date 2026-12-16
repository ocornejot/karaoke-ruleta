# Karaoke Ruleta 🎤

La pantalla grande muestra una ruleta y el video de karaoke. Cada quien se une desde su celular escaneando un QR, aparta sus canciones y la ruleta decide quién canta.

## Probarlo en tu compu (sin configurar nada)

```bash
npm install
npm run dev
```

Abre http://localhost:3000 y da clic en **Crear fiesta**. Sin Supabase, la app guarda todo en memoria: sirve para probar, pero se borra al reiniciar y los celulares se actualizan cada 5 s en lugar de al instante. Para que los celulares entren desde tu red, usa la IP de tu compu (por ejemplo `http://192.168.1.50:3000`).

## Pruebas

```bash
npm test
```

## Publicarlo (Supabase + Vercel)

### 1. Supabase (base de datos y tiempo real)

1. Crea una cuenta y un proyecto gratis en https://supabase.com.
2. En el proyecto, abre **SQL Editor** → **New query**, pega el contenido de `supabase/migrations/0001_init.sql` y dale **Run**.
3. En **Project Settings → API** copia:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (es secreta: nunca la compartas ni la subas a git)
4. Para probar en local con Supabase, crea un archivo `.env.local` con esas tres variables (usa `.env.example` como guía).

### 2. Vercel (la página)

1. Sube este repositorio a GitHub.
2. En https://vercel.com crea un proyecto nuevo importando el repositorio.
3. En **Settings → Environment Variables** agrega las mismas tres variables.
4. Da clic en **Deploy**. Vercel te da un link como `https://karaoke-ruleta.vercel.app`.

### 3. Prueba de fiesta

1. En la laptop conectada a la tele, abre el link y da clic en **Crear fiesta**.
2. Con 2 o 3 celulares (unos con datos y otros con WiFi), escanea el QR, pon tu nombre y aparta canciones.
3. En la tele, toca el nombre de quien quieras hacer administrador y da clic en **¡Empezar fiesta!**.

## Cómo funciona

- **Pantalla grande** (`/tv/CODIGO`): QR, ruleta, cuenta regresiva, video, aplausos. Es la que avanza los tiempos.
- **Celular** (`/s/CODIGO`): unirse, varios cantantes por celular, buscar en el catálogo o pegar un link de YouTube, ordenar tu lista y el panel de administrador.
- **Servidor** (`src/lib/server`): cada fiesta se guarda como un solo documento. Todos los cambios pasan por un reductor puro (`src/lib/party/reducer.ts`) que también revisa permisos.
- Los videos se revisan con oEmbed de YouTube (gratis y sin clave). La app no usa la API de búsqueda de YouTube.

Diseño: `docs/superpowers/specs/2026-12-16-karaoke-design.md` · Plan: `docs/superpowers/plans/2026-12-16-karaoke-fase-1.md`
