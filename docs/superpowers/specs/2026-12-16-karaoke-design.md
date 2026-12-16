# Karaoke con ruleta — Diseño Fase 1

Fecha: 2026-12-16

## Intención

En las fiestas familiares hacemos karaoke con YouTube, pero alguien tiene que pararse a escribir en la laptop y eso corta el ambiente. La idea: una página donde **la pantalla grande** (laptop conectada a la TV) muestra el video, una **ruleta** elige quién canta, y **cada quien desde su celular** (entrando por un QR) busca y aparta sus canciones. Más dinámico, todos participan, nadie se queda sin cantar.

Fase 1 = probarlo en fiestas propias. Si resulta divertido, después se considera lanzarlo para más gente.

## Metas

- Sesión creada desde la pantalla grande, con QR/código para que los celulares entren.
- En el celular: poner nombre, buscar canciones en el catálogo o pegar un link de YouTube, apartar hasta 10, reordenarlas y borrarlas.
- Ruleta justa por rondas con prioridad a quienes ya tienen canción.
- Cuenta regresiva configurable antes de cada canción.
- Al terminar la canción: aplausos (sonido) + animación de gente echando porras.
- Todo en tiempo real entre pantalla y celulares.

## No-metas (fase 1)

- Cuentas de usuario, login, historial entre fiestas.
- Puntuación, votaciones, letras propias, duetos.
- Monetización, multi-idioma, panel de administración.
- Moderación de contenido más allá de que el anfitrión pueda saltar canciones.

## Anti-metas (sería un fracaso aunque “funcione”)

- Que haya que tocar la laptop entre canción y canción en el flujo normal.
- Que la ruleta repita a alguien mientras otros no han cantado.
- Que la pantalla se quede “colgada” esperando sin explicar qué pasa.
- Que la gente no pueda agregar una canción porque no está en el catálogo (siempre debe estar el camino de abrir YouTube y pegar link).

## Restricciones

- Hosting en **Vercel**. Vercel no mantiene conexiones en tiempo real, por eso el estado compartido y el tiempo real van en **Supabase** (plan gratuito).
- **YouTube Data API v3**: gratis, ~100 búsquedas/día, sin plan de pago. Por eso la app en vivo **no** la usa; solo el script de precarga del catálogo.
- Los navegadores bloquean audio/video con sonido sin interacción previa: el anfitrión inicia con un clic (“Empezar fiesta”) en la pantalla grande, lo que desbloquea la reproducción.

## Enfoques considerados

1. **Next.js en Vercel + Supabase (elegido).** Una app, dos vistas. Supabase guarda estado y lo empuja en tiempo real (Realtime / Postgres changes). Gratis y sin servidor propio.
2. **Servidor propio con WebSockets (Railway/Fly).** Funciona, pero es otro servidor que mantener y pagar para algo que Supabase ya da.
3. **Todo local en la laptop, mismo WiFi.** Sin link universal, depende de la red de la casa; contradice la idea de entrar por QR desde cualquier lado.

El usuario eligió el 1. Firebase sería equivalente; se prefirió Supabase por modelar mejor rondas y filas en tablas relacionales.

## Diseño

### Vistas

- **`/` — inicio:** botón “Crear fiesta” → crea sesión y lleva a la vista TV.
- **`/tv/[codigo]` — pantalla grande (anfitrión):**
  - Antes de empezar: QR + código corto (ej. 4–5 letras), lista de participantes conectados, ajuste de cuenta regresiva (default 10 s), botón “Empezar fiesta”.
  - Durante: ruleta → “Sigue: NOMBRE” + título de la canción → cuenta regresiva → video a pantalla completa → aplausos + animación de porras → vuelve la ruleta.
  - Siempre visible (discreto): QR/código para que se unan más, ronda actual y quién falta.
  - Controles del anfitrión: pausar/reanudar, saltar canción, quitar participante, cambiar cuenta regresiva.
  - Al hacer clic en un participante de la lista: “Hacer administrador”.
  - La TV guarda una llave secreta de anfitrión (en el navegador). Si se recarga, reconstruye el estado desde la base y muestra “Continuar” para reactivar el sonido.
- **`/s/[codigo]` — celular:**
  - Primera vez: escribir nombre (se recuerda en el navegador para reconectar si se recarga).
  - **Varios cantantes por celular:** botón “Agregar otro participante”. Arriba, selector/pestañas para elegir quién está usando el celular; cada cantante tiene su propia lista. Así se le presta el celular a la abuelita o a los niños.
  - **Modo administrador** (si el anfitrión lo marcó como admin): ver la fila completa, saltar la canción actual, posponer al siguiente participante (“fue al baño”: sigue en la ronda, se elige más tarde), quitar participantes, reordenar/borrar canciones de cualquiera, pausar/reanudar. Es para no tener que pararse a la laptop.
  - Buscador en dos niveles; **la app no usa la API de búsqueda de YouTube** (sin cuota, sin clave en producción):
    1. **Catálogo propio (gratis, instantáneo):** mientras se escribe, se busca en el catálogo por título/artista. En fase 1 **empieza vacío** y crece con cada link pegado. (La precarga de ~200–300 canciones se hace al final de la fase 1, ver abajo.)
    2. **“No la encuentro → Abrir YouTube”:** abre `youtube.com/results?search_query=<texto>+karaoke` (en celular abre la app de YouTube si está instalada). El usuario copia el link del video, regresa y lo pega en “Pegar link”. Se valida con oEmbed (gratis, sin clave; también da título y miniatura). Si es válido, se aparta **y se agrega al catálogo** para todos.
  - Resultados con miniatura, título y canal; botón “Apartar”.
  - No se usan buscadores no oficiales.
  - Validación de links: acepta los formatos comunes (`youtube.com/watch?v=`, `youtu.be/`, `m.youtube.com`, `youtube.com/shorts/`, links compartidos con parámetros extra).
  - “Mis canciones”: lista ordenada (máx. 10), reordenar con flechas o arrastrar, borrar.
  - Indicador de estado: “Te toca” / “Faltan N para tu turno en esta ronda” (aprox.).

### Reglas de la ruleta

- La fiesta avanza por **rondas**. En cada ronda cada participante canta como máximo una vez.
- Candidatos del giro = participantes que **no han cantado en la ronda actual** y **tienen al menos una canción apartada**. Entre ellos se elige al azar (la animación de la ruleta muestra solo a los candidatos).
- Si no hay candidatos pero quedan participantes de la ronda sin canción: la ronda termina y empieza la siguiente; la pantalla les recuerda “¡X, Y, elijan canción! 🎵”. Si nadie en toda la fiesta tiene canción, la pantalla espera con ese mensaje y gira en cuanto alguien aparte una. Nadie puede congelar la fiesta.
- Un participante pospuesto por un admin sigue siendo candidato en la ronda, pero no en el giro inmediato.
- Cuando todos los participantes de la ronda han cantado, empieza una nueva ronda.
- Quien se une a media ronda entra a la ronda actual.
- Se canta la **primera** canción de la lista de la persona; al empezar, sale de su lista (libera un lugar).
- Si el anfitrión salta una canción, cuenta como turno cantado.

### Reproducción

- YouTube IFrame Player API embebido. El evento de “terminó” dispara aplausos + animación (unos segundos) y luego la siguiente ruleta.
- **Validación previa:** al apartar una canción se verifica que el video existe y se puede insertar (oEmbed de YouTube, gratis, o `videos.list` a 1 unidad). Mientras suena una canción, la TV vuelve a verificar la primera canción de cada candidato del siguiente giro. Una canción inválida se marca en el celular de su dueño (“este video ya no funciona”) y no cuenta para ser candidato.
- Si aun así un video falla al reproducir (error del reproductor), se intenta automáticamente la siguiente canción de esa persona; si no tiene otra, no pierde su turno y sigue en la ronda.

### Aplausos y porras

- Sonido de aplausos (archivo de audio libre de derechos incluido en el proyecto).
- Animación en pantalla de público echando porras (emojis/ilustraciones animadas con CSS, confeti). Alegre, corta (~4–6 s), sin bloquear.

### Datos (Supabase)

- `sessions`: id, código, cuenta regresiva (s), estado (lobby / girando / cuenta / cantando / celebrando / esperando / pausado), ronda actual, turno actual (participante + canción), timestamps.
- `participants`: id, sesión, nombre, es_admin, dispositivo (id del navegador que lo creó; un dispositivo puede tener varios), pospuesto, unido en.
- `queue_items`: id, participante, videoId, título, miniatura, canal, posición.
- `round_turns`: sesión, ronda, participante (quién ya cantó en cada ronda).
- `catalog`: videoId (único), título, canal, miniatura, veces apartada, última validación, válido. Compartido entre todas las fiestas. Se busca por texto (búsqueda de texto de Postgres) y se ordena por popularidad.
- Columnas extra en `catalog`: artista, origen (precargado / agregado por usuario).

### Precarga del catálogo (al final de la fase 1, cuando lo básico ya funcione)

- Una lista de ~200–300 canciones (título + artista) revisada por el usuario.
- Un script de una sola vez (fuera de la app) usa la API oficial de YouTube con una clave de desarrollo para encontrar un video de karaoke insertable por canción (`"<título> <artista> karaoke"`, `videoEmbeddable=true`). ~100 búsquedas por día de cuota gratis → se completa en ~3 días, el script reanuda donde se quedó.
- El resultado se guarda como archivo de semilla en el repo y se carga a Supabase.

La **pantalla TV es la autoridad** que avanza el estado (gira, cuenta, reproduce, celebra); los celulares solo escriben su nombre y su lista. Así se evitan carreras entre dispositivos.

### Seguridad mínima (fase 1)

- Sin login. Cualquiera con el código puede unirse. El celular guarda un identificador de dispositivo en el navegador; solo modifica las listas de los participantes que creó.
- Las acciones de control (avanzar, saltar, quitar, posponer, reordenar ajenas) solo las aceptan la TV (llave de anfitrión) o participantes marcados como admin, validadas del lado del servidor.
- Políticas de Supabase razonables para que nadie borre la sesión ajena, sin sobre-ingeniería: es para fiestas privadas.

## Decidido por el usuario

- Ruleta por rondas, justa, con prioridad a quien ya tiene canción.
- Cuenta regresiva configurable por sesión (default 10 s).
- Hasta 10 canciones por persona, reordenables; al cantar una se libera un lugar.
- Aplausos + animación de porras al terminar.
- Next.js en Vercel + Supabase.
- Fase 1 lo más básica posible.
- Un celular puede manejar varios participantes (para prestarlo).
- Validar que los videos funcionan antes de que le toque a alguien.
- Administradores desde el celular (saltar canción, posponer participante, quitar, mover canciones).
- Búsqueda: catálogo propio (vacío al inicio; precarga de ~200–300 canciones al final de la fase 1); si no está, abrir YouTube, copiar y pegar el link, y ese link se agrega al catálogo. Sin API de búsqueda en la app. Nada de buscadores no oficiales.

## Decisiones mías (corregibles)

- Rondas con giro aleatorio entre candidatos (no orden fijo).
- El botón “Abrir YouTube” agrega “karaoke” a lo que se escribió.
- El catálogo es compartido entre fiestas.
- La precarga se hace con un script de una sola vez usando la API oficial (~3 días de cuota gratis).
- Siguiente ronda automática si solo quedan participantes sin canción.
- Si un video falla, se intenta la siguiente canción de esa persona sin perder su turno.
- Administradores: el anfitrión los marca desde la TV; posponer = sigue en la ronda pero no en el giro inmediato.
- Saltar la canción (decisión de un admin) cuenta como turno cantado.
- Código corto + QR; nombre guardado en el navegador.
- La TV controla el avance del estado.

## Se deja al constructor

- Librerías de UI, animación de la ruleta, estilo visual.
- Archivo de aplausos concreto y diseño de la animación de porras.
- Esquema exacto de tablas, políticas RLS y estructura de carpetas.
- Cómo reordenar en el celular (arrastrar o flechas).
