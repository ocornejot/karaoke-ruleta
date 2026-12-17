# Karaoke Ruleta — Tanda 2: emoción y avisos

Fecha: 2026-12-16 · Rama: `fase-1` · Diseño base: `2026-12-16-karaoke-design.md`

## Por qué

La primera prueba real en casa mostró dos cosas:

1. Cuando algo falla, nadie se entera. Pasó con un video: la TV estaba abierta con la IP de la red, YouTube lo rechazó (error 150) y la canción desapareció sin explicación.
2. La fiesta necesita más emoción para quien canta y para quien mira. El aplauso sintético suena "a pescado friéndose".

Esta tanda arregla los avisos y le da al público formas de participar (reacciones y calificación) y de ver cómo va la noche (tops y "podrían seguir").

## Metas

- Que una falla de video se vea: en la TV y en el cel de esa persona, con el título de la canción y qué hacer.
- Sonidos reales, no sintéticos.
- Que el público participe desde su cel sin estorbar la letra del video.
- Tops de la noche que motiven sin hacer sentir mal a nadie.

## No-metas (para después)

- **Dueto.** Ya hay reglas acordadas, apuntadas al final.
- **"Sorpréndeme" de un artista.** Espera al catálogo de canciones conocidas.
- **Catálogo precargado** de 200–300 canciones.
- **Persistir el historial** después de terminar la fiesta.

## Anti-metas

- Que algo tape la letra del karaoke mientras alguien canta.
- Calificaciones que humillen: no se muestra quién calificó bajo, y no hay "peor calificado".
- Gastar créditos o cuota de YouTube.
- Que la calificación sea obligatoria. Viene apagada y se activa a propósito.

## Enfoques considerados

**Cómo viajan las reacciones del cel a la TV:**

- **A. Por el servidor y Supabase Realtime (elegido).** El cel manda la reacción a `/reactions`. El servidor la emite al instante por el canal de la fiesta y suma 1 al contador del turno.
  - En modo memoria (sin Supabase), la TV recibe las reacciones al refrescar, con hasta 5 segundos de retraso. Se aceptó porque ese modo es solo de prueba.
  - El conteo se guarda en el estado de la fiesta, y el servidor junta los clics para no escribir en cada toque (ver abajo).
- B. Cel → Supabase directo, sin pasar por el servidor. Es más rápido, pero obliga a abrir permisos públicos en Supabase. Lo descarté por seguridad y porque rompe la regla de "solo el servidor escribe".
- C. Que la TV cuente las reacciones y reporte el total al terminar la canción. Es simple, pero se pierden si la TV se recarga, y no funciona en modo memoria. Lo descarté.

**Sonidos:**

- Elegí archivos reales con licencia libre (CC0 o dominio público) en `public/sounds/`. Antes de integrarlos, Octavio los escucha y los aprueba.
- El sintetizado queda como respaldo si un archivo no carga.

## Diseño

### 1. Aviso "abre en localhost" (solo pruebas locales)

Si la TV detecta que se abrió con la IP de la red (`location.hostname === NEXT_PUBLIC_LAN_HOST`), muestra una franja grande: *"Abre esta pantalla en http://localhost:3000 para que se reproduzcan los videos"*.

En producción `NEXT_PUBLIC_LAN_HOST` va vacío, así que la franja nunca aparece.

### 2. Aviso de video que no se pudo reproducir

En `videoFailed`:

- La canción que falló **regresa al inicio de la lista** de la persona, marcada `invalid` (en rojo, con "No se pudo reproducir").
  - La persona puede borrarla o dejarla. La ruleta ya ignora las canciones inválidas.
  - Si la lista está llena (10), la canción sí se descarta.
- El estado guarda `lastFailure = { participantId, title, at }`.
  - La TV lo muestra unos 6 s: *"No se pudo reproducir 'TÍTULO' de NOMBRE. YouTube no permite usar ese video fuera de su página."*
  - El cel de esa persona lo muestra hasta que lo cierre o agregue otra canción.
- Se queda la regla actual: la falla marca el video como inválido en el catálogo. Está pendiente revisarla en la revisión final.

### 3. Sonidos reales

**Elegidos por Octavio:**

| Momento | Sonido | Duración |
|---|---|---|
| Termina la canción ("¡Bravo!") | `final-mezcla-2-larga`: aplausos de 300 personas + gritos "¡yeah!" escalonados + silbidos | 7 s |
| Sale "¡Sigue: NOMBRE!" | voz que grita **solo el nombre**, seguida de `anuncio-mezcla` (aplauso + gritos) | ~3–4 s |
| Gira la ruleta | redoble `Drum Roll 1 L` (BigSoundBank #2402) | 5 s |

- Las mezclas se hicieron con ffmpeg a partir de grabaciones CC0 de BigSoundBank (#0020, #0236, #0237, #3521) más silbidos generados. Las fuentes quedan anotadas en `public/sounds/CREDITOS.md`, aunque la licencia no pide crédito.

**Voz del nombre (estilo "¡¡OCTAVIO!!"):**

- Usa `speechSynthesis` del navegador, gratis y sin internet, con las voces del sistema de la laptop de la TV.
- Prefiere, en orden:
  1. una voz `es-MX`;
  2. "Google español";
  3. cualquier voz `es-*`.
- Si no hay ninguna voz en español, se calla y suenan solo los vítores.
- Dice solo el nombre, rápido y enérgico: `rate ≈ 1.15`, `pitch ≈ 1.2`, con signos de exclamación.
- Los vítores entran ~0.7 s después.
- **Se puede apagar** con "🔊 Voz del anunciador" (prendida de inicio) en cualquier momento, por si cansa:
  - en el lobby de la TV;
  - en los controles de la TV durante la fiesta;
  - desde el cel de un admin.
  - Se guarda en `settings.announcerVoice`.
- El eco "de estadio" queda opcional: solo si sale fácil con Web Audio. Si no, va sin eco.

- Se tocan con `<audio>` o Web Audio desde `public/sounds/*.mp3`.
- Basta un clic en la TV para que el navegador permita el sonido. Ese clic ya se da en "¡Empezar fiesta!" o en "Continuar".

### 4. "Podrían seguir"

Una lista **revuelta** con cada persona que puede cantar en esta ronda y el título de su próxima canción válida. Ejemplo: *Claudia — Hermoso Cariño*.

- No se excluye a nadie por estar pospuesto.
- El orden se baraja cada vez que cambia la lista, para no adelantar a la ruleta.
- Los títulos ya vienen de oEmbed, así que no hay costo.
- **Dónde:**
  - en la TV, en la sala de espera (lobby y "esperando canciones") y al lado de la ruleta mientras gira;
  - en el cel, como sección en la pestaña de cada persona.

### 5. Historial y tops

El estado gana `history: Performance[]`. Al pasar de turno (`next`), o al saltar una canción que ya sonaba, se agrega:

`{ turnId, participantId, name, title, dedication?, reactions: number, ratingSum: number, ratingCount: number, skipped: boolean }`

**Tops:**

- **Quién ha cantado más:** número de presentaciones no saltadas por persona. Muestra los 3 primeros.
- **Presentación más reaccionada:** la de más reacciones, con nombre, canción y número.
- **Mejor calificada** (solo si la calificación está activa): mayor promedio entre las presentaciones con al menos 2 votos.
- **Dónde:**
  - en la TV, en la sala de espera y unos segundos durante la celebración ("Va ganando…");
  - en el cel, en una pestaña "🏆 Top".

### 6. Dedicatoria

- Campo opcional al apartar una canción: "Dedicada a…", de 60 caracteres máximo. Se guarda en `Song.dedication`.
- Se muestra en la pantalla "¡Sigue: NOMBRE!" y en la barra de estado mientras canta: *"🎁 Para mi mamá ❤️"*.

### 7. Reacciones

- Mientras alguien canta, los cels muestran botones 👏 🔥 ❤️ 😂 🌹 🎉. Quien canta también puede verlos.
- Cada toque envía `POST /api/parties/CODE/reactions { emoji }` con un límite de unas 4 por segundo por cel (el cel agrupa los toques extra).
- **En la TV:**
  - cada emoji sube flotando por la **orilla izquierda o derecha** (franjas de ~12% del ancho), medio transparente, durante ~3 s;
  - hay un máximo de ~30 emojis en pantalla para que no se sature;
  - nunca pasan por el centro, para no tapar la letra.
- **Conteo:**
  - el servidor suma las reacciones en memoria durante unos 2 s y escribe un solo incremento en `turn.reactions`;
  - con Supabase en Vercel cada petición puede caer en una instancia distinta, así que cada petición escribe su +n con un reintento de versión;
  - si alguna se pierde por choque de versiones, solo baja un poco el conteo, que no tiene que ser exacto.

### 8. Calificación con estrellas (opcional)

- `settings.ratingsEnabled` viene apagada. La cambia la TV en el lobby, o un admin desde su cel en cualquier momento.
- Si está activa, el cel muestra ⭐ 1–5 mientras alguien canta y durante la celebración.
- **Un voto por cel:** se guarda `turn.ratings[deviceId] = stars` y se puede cambiar.
- El cel de quien canta no puede calificar ese turno.
- La TV muestra el promedio en "¡Bravo, NOMBRE!" (*"★ 4.6 · 8 votos"*). Nunca se muestra quién votó qué.

## Cambios al modelo (resumen)

- `Song.dedication?: string`
- `Turn.reactions: number`, `Turn.ratings: Record<deviceId, 1..5>`
- `PartyState.history: Performance[]`, `PartyState.lastFailure: { participantId, title, at } | null`, `PartyState.settings: { ratingsEnabled: boolean; announcerVoice: boolean }`
- Acciones nuevas: `react { turnId, count }`, `rate { turnId, stars }`, `setSetting { key: 'ratingsEnabled' | 'announcerVoice', value }`, `dismissFailure`
- La vista pública **no** expone `ratings` por cel. Solo expone el promedio, el número de votos y `myRating` del cel que pregunta.
- Las fiestas que ya existen y no tienen estos campos se leen con valores por omisión.

## Reglas del dueto (acordadas para la siguiente versión)

- Invitar a alguien **cuenta como su turno** de esa ronda: la ruleta ya no lo escoge en esa ronda.
- **No hace falta que acepte.** Quien aparta la canción elige al compañero de la lista.
- Si el compañero no está al llegar el turno, hay dos opciones:
  - **posponer:** la canción vuelve a entrar a la ruleta más tarde;
  - **descartar:** se quita la canción, por si ya se fue.
- **Pendiente:** si el invitado ya cantó en esta ronda, ¿gasta su turno de la siguiente o va de regalo?

## Decisiones mías (revisar)

- Las reacciones solo están disponibles mientras alguien canta, no en la ruleta ni en la celebración.
- La mejor calificada pide un mínimo de 2 votos.
- La canción que falla regresa a la lista en rojo en lugar de desaparecer.
- Hay 6 emojis fijos.
- La calificación viene apagada de inicio.

## Ajustes después de la primera prueba (2026-12-17)

Pedidos por Octavio después de probar en casa:

1. **Reacciones más vistosas:**
   - más grandes y con tamaño variable;
   - cada una sale con un retraso aleatorio (0–1.5 s) cuando llegan varias juntas, en lugar de salir en fila;
   - se reparten al azar entre las orillas izquierda y derecha;
   - se mecen al subir;
   - transparencia ~65%; nunca pasan por el centro.
   - Habrá un demo temporal `/demo/reacciones`, solo en desarrollo, que se quita cuando Octavio lo apruebe.
2. **Recorte automático de intro y outro:**
   - todo video arranca en el segundo 8 y se da por terminado 8 s antes del final;
   - los videos de menos de 60 s no se recortan;
   - **"↺ Reiniciar desde el inicio"** (admin y controles de la TV) vuelve a poner el video en 0 s, sin recortar el inicio, para videos cuya letra empieza de inmediato.
3. **"🎉 Terminar y aplaudir"** (admin y controles de la TV): termina la canción con aplausos y cuenta como cantada. Es distinto de "Saltar".
4. **Dedicatoria con más presencia:**
   - grande en "Sigue: NOMBRE";
   - visible arriba a la izquierda mientras se canta.
5. **Celebración con número de reacciones:** "🔥 23 reacciones".

## Pendientes para después

- **Modo aleatorio** (idea de la novia de Octavio): cada quien elige una canción, la ruleta escoge al cantante **y también la canción** al azar de entre las que eligieron todos. Es un modo especial tipo **reto**: solo si lo quieren activar. El modo normal sigue igual.
- Dueto (reglas arriba).
- "Sorpréndeme" de un artista (con el catálogo de canciones conocidas).
- Catálogo precargado de 200–300 canciones.

## Tanda 3 (2026-12-17): ruleta pareja, transiciones suaves, música y "ya cantaste"

Decisiones de Octavio después de la segunda prueba:

1. **Modo de ruleta** (`settings.rouletteMode`), que se elige en el lobby o en el panel de admin:
   - `withSong` (por omisión, como hoy): entran a la ruleta solo quienes tienen canción.
   - `everyone` ("parejo"): entran todos, tengan canción o no, y nadie repite en la ronda. Si sale alguien sin canción:
     - la tele muestra "¡NOMBRE, elige tu canción!" y **espera sin límite de tiempo** (estado `choosing`);
     - en su cel aparece "¡Te toca! Elige tu canción";
     - en cuanto aparta una, pasa a la cuenta regresiva;
     - si no aparece, un admin lo salta (cuenta como que ya pasó en esa ronda).
   - En los dos modos **la rueda muestra todos los nombres** (todos los que no están pospuestos; en `withSong`, quienes tienen canción, o toda la fiesta si son menos de 2). Quién gana se sigue decidiendo con las reglas justas. Los que ya cantaron no se marcan en la rueda, para no perder el suspenso.
2. **Posponer de verdad:** la persona pospuesta queda **fuera de la ruleta** hasta que un admin le da "↩ Regresar a la ruleta" (`unpostpone`). Si todos los que tienen canción están pospuestos, la fiesta espera.
3. **Transiciones suaves:**
   - **Al empezar:** se salta la intro de **5 s** (antes 8); el video aparece desde negro y el volumen sube en ~2 s.
   - **Al terminar:** la canción termina **10 s antes** (antes 8). Durante unos 3 s el karaoke sigue visible: baja el volumen mientras suenan los aplausos y el video se desvanece hacia "¡Bravo, NOMBRE!".
   - **Celebración:** ~6 s de "¡Bravo!" (reacciones, estrellas) y luego **5 s del 🏆 Top de la noche** antes de la siguiente ruleta (`CELEBRATE_MS = 11000`).
4. **Música de espera:**
   - suena en loop, suave, en el lobby, en "esperando canciones" y mientras alguien elige canción (`choosing`); se apaga al girar la ruleta;
   - se puede apagar (`settings.waitingMusic`, prendida de inicio) desde el lobby, los controles de la tele o el panel de admin;
   - el archivo es una grabación de **dominio público** de Wikimedia Commons que elige Octavio;
   - por las reglas de reproducción automática del navegador, empieza con el primer clic en la tele.
5. **Celular:**
   - los botones **⚙︎ Admin** y **🏆 Top** van **fijos arriba**, en el encabezado, siempre visibles;
   - en la pestaña de cada participante aparece **"Ya cantaste"**: sus presentaciones, cada una con **"🔎 Más de este cantante"**:
     - se saca el artista del título (lo que va antes de " - "; sin "Karaoke" ni paréntesis);
     - se pone en el buscador del catálogo;
     - si no hay resultados, el botón "▶ Abrir YouTube" ya trae "ARTISTA karaoke".
