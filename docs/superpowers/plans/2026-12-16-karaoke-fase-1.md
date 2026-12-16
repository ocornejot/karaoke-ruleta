# Karaoke con ruleta — Plan de implementación Fase 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una web donde la pantalla grande muestra ruleta + video de karaoke de YouTube y los celulares (por QR) se unen, apartan canciones pegando links o desde el catálogo, y administran la fiesta.

**Architecture:** Next.js (App Router) en Vercel. Todo el estado de una fiesta vive en **un solo documento JSON** (`sessions.state`) en Supabase, con control de versión optimista. Cada cambio pasa por un **reductor puro** (`applyAction`) en el servidor, que también decide permisos. Después de cada escritura el servidor emite un *broadcast* de Supabase Realtime `changed` y los clientes vuelven a pedir la vista. Los clientes nunca tocan la base directamente. La TV es quien avanza los tiempos (ruleta → cuenta → canción → aplausos) mandando acciones con `turnId`.

**Tech Stack:** Next.js (último estable, App Router, TypeScript, Tailwind), Supabase (Postgres + Realtime broadcast), `@supabase/supabase-js`, `qrcode.react`, Vitest, YouTube IFrame Player API, Web Audio API.

**Spec:** `docs/superpowers/specs/2026-12-16-karaoke-design.md`

## Global Constraints

- Idioma de la interfaz: español (México). Identificadores de código en inglés.
- Máximo **10** canciones por participante.
- Cuenta regresiva configurable por sesión, default **10 s**, rango permitido 3–60 s.
- Código de fiesta: 4 letras del alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ` (sin I, L, O).
- La app **no** usa la YouTube Data API ni buscadores no oficiales. Validación de videos solo con oEmbed: `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<ID>&format=json`.
- Miniatura: `https://i.ytimg.com/vi/<ID>/mqdefault.jpg`.
- Botón "Abrir YouTube": `https://www.youtube.com/results?search_query=<texto codificado>+karaoke`.
- Variables de entorno: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (esta última solo servidor).
- Las tablas de Supabase tienen RLS activado **sin políticas** para `anon`: solo el servidor (service role) lee/escribe.
- Nombre de participante: 1–30 caracteres tras `trim`. Máximo 50 participantes por fiesta.
- Tiempos de la TV: animación de ruleta `SPIN_MS = 5000`, celebración `CELEBRATE_MS = 5000`.
- Precarga del catálogo **fuera de este plan** (se hace al final de la fase 1, por separado).

## Review Focus

1. **La TV manda dos veces la misma acción de tiempo** (doble pestaña, reintento de red) → la segunda se ignora (`stale`) y nadie se salta turno. Test en Task 5.
2. **Un admin quita al participante que está cantando** → el turno termina sin contarle canción y la fiesta sigue a la siguiente ruleta. Test en Task 5.
3. **Texto pegado que no es un link limpio** (texto de "compartir" de la app con frase + link, `&list=`/`&t=`/`si=` extras, espacios, link de canal o basura) → se extrae el ID o se muestra "Ese link no parece de un video de YouTube". Test en Task 1.
4. **Varios celulares escriben a la vez** (dos apartan canción al mismo tiempo) → ninguna escritura se pierde; el conflicto de versión se reintenta. Test en Task 7.
5. **Un celular se duerme y se pierde avisos en tiempo real** → al volver a la pestaña vuelve a pedir la vista; además hay sondeo cada 5 s. Verificación manual en Task 9.

---

## Estructura de archivos

```
src/
  lib/youtube/parse.ts          parseYouTubeId
  lib/youtube/oembed.ts         checkVideo
  lib/party/types.ts            PartyState, Participant, Song, Turn, PartyAction, Actor, Result
  lib/party/roulette.ts         pickNext
  lib/party/reducer.ts          applyAction (+ authz interna)
  lib/party/view.ts             toView, PartyView
  lib/party/ids.ts              generateCode, hashHostKey
  lib/party/director.ts         directorAction (lógica de tiempos de la TV, pura)
  lib/server/store.ts           interfaces SessionStore, CatalogStore + mutateSession
  lib/server/memoryStore.ts     implementación en memoria (tests)
  lib/server/supabaseStore.ts   implementación Supabase
  lib/server/notify.ts          broadcast "changed"
  lib/server/service.ts         createParty, dispatch, addSong, revalidateUpcoming, searchCatalog
  lib/server/deps.ts            getDeps() (producción)
  app/api/...                   rutas delgadas
  app/page.tsx                  inicio
  app/s/[code]/...              celular
  app/tv/[code]/...             pantalla grande
  lib/client/useParty.ts        fetch + realtime + sondeo
  lib/client/identity.ts        deviceId / hostKey en localStorage
  lib/sound/applause.ts         aplausos sintetizados
supabase/migrations/0001_init.sql
```

---

### Task 1: Proyecto base + lector de links de YouTube

**Files:**
- Create: proyecto Next.js en la raíz (`create-next-app`), `vitest.config.ts`, `.env.example`, `src/lib/youtube/parse.ts`
- Test: `src/lib/youtube/parse.test.ts`

**Interfaces:**
- Produces: `parseYouTubeId(input: string): string | null`

- [ ] **Step 1: Crear proyecto**

Run: `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes` (la carpeta ya tiene `docs/`; si el CLI se niega, generar en carpeta temporal y mover). Luego `git init`, `npm i -D vitest`, script `"test": "vitest run"`. `.env.example` con las tres variables. `.gitignore` incluye `.env*.local`.

- [ ] **Step 2: Escribir tests que fallan**

```ts
const ID = 'dQw4w9WgXcQ';
it.each([
  [`https://www.youtube.com/watch?v=${ID}`, ID],
  [`https://youtube.com/watch?v=${ID}&list=PL123&index=4`, ID],
  [`https://m.youtube.com/watch?v=${ID}&t=42s`, ID],
  [`https://youtu.be/${ID}?si=abcDEF`, ID],
  [`https://www.youtube.com/shorts/${ID}`, ID],
  [`https://www.youtube.com/embed/${ID}`, ID],
  [`https://www.youtube.com/live/${ID}`, ID],
  [`https://music.youtube.com/watch?v=${ID}`, ID],
  [`  ${ID}  `, ID],
  [`Mira este karaoke 🎤 https://youtu.be/${ID}?si=x`, ID],
])('extrae id de %s', (input, out) => expect(parseYouTubeId(input)).toBe(out));
it.each(['', 'hola', 'https://www.youtube.com/@canal', 'https://vimeo.com/123',
  'https://www.youtube.com/watch?v=corto', 'https://example.com/watch?v=' + ID])
  ('rechaza %s', (input) => expect(parseYouTubeId(input)).toBeNull());
```

- [ ] **Step 3: Correr** `npm test` → FAIL (no existe `parseYouTubeId`).
- [ ] **Step 4: Implementar** en `parse.ts`: busca la primera URL en el texto (o acepta un ID suelto de 11 chars `[A-Za-z0-9_-]`), usa `URL`, acepta hosts `youtube.com`, `www.`, `m.`, `music.`, `youtu.be`.
- [ ] **Step 5: Correr** `npm test` → PASS. `npm run build` → éxito.
- [ ] **Step 6: Commit** `git add -A && git commit -m "chore: scaffold Next.js + parseYouTubeId"`

---

### Task 2: Verificar video con oEmbed

**Files:**
- Create: `src/lib/youtube/oembed.ts`
- Test: `src/lib/youtube/oembed.test.ts`

**Interfaces:**
- Produces:
```ts
type VideoCheck =
  | { ok: true; videoId: string; title: string; channel: string; thumbnail: string }
  | { ok: false; reason: 'not_embeddable' | 'not_found' | 'network' };
checkVideo(videoId: string, fetchImpl?: typeof fetch): Promise<VideoCheck>
```

- [ ] **Step 1: Tests que fallan** (con `fetchImpl` falso):
  - 200 `{title:'La Bikina (Karaoke)', author_name:'KaraokeMX'}` → `{ok:true, title:'La Bikina (Karaoke)', channel:'KaraokeMX', thumbnail:'https://i.ytimg.com/vi/<id>/mqdefault.jpg'}`.
  - 401 → `not_embeddable`; 403 → `not_embeddable`; 404 → `not_found`; 400 → `not_found`.
  - `fetch` lanza error o 500 → `network`.
  - La URL llamada es exactamente la de Global Constraints.
- [ ] **Step 2: Correr** → FAIL.
- [ ] **Step 3: Implementar** con timeout de 5 s (`AbortSignal.timeout(5000)`; timeout → `network`).
- [ ] **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat: checkVideo via oEmbed`

---

### Task 3: Tipos de la fiesta + ruleta (`pickNext`)

**Files:**
- Create: `src/lib/party/types.ts`, `src/lib/party/roulette.ts`
- Test: `src/lib/party/roulette.test.ts`

**Interfaces:**
- Produces (`types.ts`):
```ts
type Status = 'lobby' | 'spinning' | 'countdown' | 'singing' | 'celebrating' | 'waiting';
interface Song { id: string; videoId: string; title: string; channel: string; thumbnail: string; invalid?: boolean }
interface Participant { id: string; name: string; deviceId: string; isAdmin: boolean; postponed: boolean; joinedAt: number; queue: Song[] }
interface Turn { id: string; participantId: string; song: Song; candidates: string[] } // candidates = ids mostrados en la ruleta
interface PartyState {
  code: string; createdAt: number; countdownSeconds: number;
  status: Status; paused: boolean; round: number; sungThisRound: string[];
  participants: Participant[]; turn: Turn | null; reminder: string[]; // nombres sin canción
}
type Actor = { kind: 'host' } | { kind: 'device'; deviceId: string } | { kind: 'system' };
type PartyError = 'forbidden' | 'not_found' | 'invalid' | 'queue_full' | 'duplicate' | 'stale' | 'too_many';
type Result = { ok: true; state: PartyState } | { ok: false; error: PartyError };
interface Ctx { now: number; rng: () => number; newId: () => string }
```
- Produces (`roulette.ts`):
```ts
type Pick =
  | { kind: 'pick'; participantId: string; songIndex: number; candidates: string[]; newRound: boolean; reminder: string[] }
  | { kind: 'wait'; reminder: string[] };
pickNext(state: PartyState, rng: () => number): Pick
```

Reglas (del spec): elegible = no está en `sungThisRound` y tiene al menos una canción no `invalid` (`songIndex` = índice de la primera válida). Si no hay elegibles pero alguien de la fiesta tiene canción válida → nueva ronda (`newRound: true`, se evalúa como si `sungThisRound` estuviera vacío) y `reminder` = nombres de quienes **no** tienen canción válida. Si nadie tiene canción → `wait` con `reminder` = todos sin canción. Entre elegibles se prefieren los no `postponed`; si solo hay pospuestos, se elige entre ellos. `candidates` = el conjunto del que se eligió. Elección: `Math.floor(rng() * n)`.

- [ ] **Step 1: Tests que fallan** (helper `party({...})` para armar estados):
  - A, B, C con canción, ninguno cantó → `candidates` = [A,B,C]; `rng=()=>0` → A; `rng=()=>0.99` → C.
  - A ya cantó en la ronda → candidatos [B,C].
  - A y B cantaron, C sin canción → `newRound: true`, candidatos [A,B], `reminder: ['C']`.
  - Nadie tiene canción → `{kind:'wait', reminder:['A','B','C']}`.
  - B solo tiene canciones `invalid` → B no es candidato.
  - Primera canción de A `invalid`, segunda válida → `songIndex: 1`.
  - B `postponed` → candidatos [A,C]; si solo B es elegible → candidatos [B].
  - Participante que se une a media ronda (no está en `sungThisRound`) es candidato.
- [ ] **Step 2: Correr** → FAIL.
- [ ] **Step 3: Implementar** `pickNext`.
- [ ] **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat: party types and roulette pickNext`

---

### Task 4: Reductor — participantes, canciones y permisos

**Files:**
- Create: `src/lib/party/reducer.ts`
- Test: `src/lib/party/reducer.participants.test.ts`

**Interfaces:**
- Consumes: tipos de Task 3.
- Produces: `applyAction(state: PartyState, action: PartyAction, actor: Actor, ctx: Ctx): Result`, `initialState(code: string, now: number): PartyState` (status `lobby`, `countdownSeconds: 10`, `round: 1`), y el tipo:
```ts
type PartyAction =
  | { type: 'join'; name: string }                                   // cualquier device
  | { type: 'addSong'; participantId: string; song: Omit<Song, 'id' | 'invalid'> } // dueño
  | { type: 'removeSong'; participantId: string; songId: string }    // dueño o admin
  | { type: 'reorderQueue'; participantId: string; songIds: string[] } // dueño o admin
  | { type: 'setAdmin'; participantId: string; isAdmin: boolean }    // host
  | { type: 'setCountdown'; seconds: number }                        // host
  | { type: 'removeParticipant'; participantId: string }             // admin
  | { type: 'postpone'; participantId: string }                      // admin
  | { type: 'pause' } | { type: 'resume' }                           // admin
  | { type: 'start' }                                                // host
  | { type: 'beginCountdown'; turnId: string }                       // host
  | { type: 'startSong'; turnId: string }                            // host
  | { type: 'songEnded'; turnId: string }                            // host
  | { type: 'next'; turnId: string }                                 // host
  | { type: 'videoFailed'; turnId: string }                          // host
  | { type: 'skip'; turnId: string }                                 // admin
  | { type: 'markInvalid'; videoIds: string[] };                     // system
```
Permisos: `host` puede todo excepto `markInvalid`; "admin" = host o device dueño de algún participante con `isAdmin`; "dueño" = device cuyo `deviceId` coincide con el del participante; `system` solo `markInvalid`. Las acciones de turno (de `start` a `skip`) se implementan en Task 5; aquí devuelven `invalid`.

- [ ] **Step 1: Tests que fallan:**
  - `join` con nombre `'  Tía Carmen  '` → participante `name: 'Tía Carmen'`, `deviceId` del actor, `isAdmin:false`, `queue:[]`. Nombre vacío o de 31 chars → `invalid`. Participante 51 → `too_many`.
  - El mismo device hace `join` dos veces → dos participantes con el mismo `deviceId` (celular compartido).
  - `addSong` por el dueño → canción con `id` nuevo al final; el 11° → `queue_full`; mismo `videoId` ya en su lista → `duplicate`; device ajeno no admin → `forbidden`.
  - `reorderQueue` con ids permutados → nuevo orden; con ids que no coinciden exactamente con la lista → `invalid`.
  - `removeSong` por admin de otro participante → OK.
  - `setAdmin` por device → `forbidden`; por host → OK; después ese device puede `removeParticipant`.
  - `setCountdown` 2 o 61 → `invalid`; 15 → OK.
  - `markInvalid(['X'])` por `system` → toda canción con `videoId 'X'` en cualquier cola queda `invalid: true`; por host → `forbidden`.
  - `applyAction` nunca muta el estado de entrada (comparar con `structuredClone` previo).
- [ ] **Step 2: Correr** → FAIL.
- [ ] **Step 3: Implementar** (reductor inmutable, función `authorize(state, actor, level, participantId?)` interna).
- [ ] **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat: reducer for participants, queues and permissions`

---

### Task 5: Reductor — flujo de turnos

**Files:**
- Modify: `src/lib/party/reducer.ts`
- Test: `src/lib/party/reducer.turns.test.ts`

**Interfaces:**
- Consumes: `pickNext` (Task 3).
- Produces: comportamiento de las acciones de turno. Helper interno `advance(state, ctx)`: llama `pickNext`; si `pick` → saca la canción (`songIndex`) de la cola del participante, `turn = {id: newId(), participantId, song, candidates}`, `status: 'spinning'`, `reminder`, limpia `postponed` de todos y, si `newRound`, `round+1` y `sungThisRound: []`. Si `wait` → `status:'waiting'`, `turn:null`, `reminder`.

Transiciones (acciones con `turnId` distinto a `state.turn?.id` o con status que no corresponde → `stale`, sin cambios):
- `start`: solo en `lobby` → `advance`.
- `beginCountdown`: `spinning` → `countdown`.
- `startSong`: `countdown` → `singing`.
- `songEnded`: `singing` → `celebrating`, agrega participante a `sungThisRound`.
- `next`: `celebrating` → `advance`.
- `skip` (admin): en `spinning|countdown|singing` → agrega a `sungThisRound` y `advance` (sin celebración).
- `videoFailed`: `singing`/`countdown` → marca esa canción `invalid` donde aparezca; si el participante tiene otra canción válida → se saca, nuevo `turn` (nuevo id, mismo participante, `candidates: [participantId]`), `status:'singing'`; si no → `advance` sin agregarlo a `sungThisRound`.
- `removeParticipant` del que tiene el turno actual → se quita y `advance`. Si estaba en `sungThisRound`, se quita de ahí.
- `addSong` cuando `status === 'waiting'` y `!paused` → después de agregar, `advance`.
- `pause`/`resume`: solo cambian `paused`. `resume` en `waiting` → `advance`.
- `postpone`: marca `postponed: true` (no cambia el turno actual).

- [ ] **Step 1: Tests que fallan:**
  - Recorrido completo con A y B: `start` → spinning (canción sale de la cola de A) → `beginCountdown` → `startSong` → `songEnded` (A en `sungThisRound`) → `next` → turno de B.
  - **Review Focus 1:** `beginCountdown` repetido con el mismo `turnId` → el segundo da `stale` y el estado no cambia; `next` con un `turnId` viejo → `stale`.
  - **Review Focus 2:** admin `removeParticipant` del que canta → ya no está, `sungThisRound` no lo contiene, hay nuevo turno o `waiting`.
  - `skip` en `singing` → cuenta como cantado, siguiente turno sin pasar por `celebrating`.
  - `videoFailed` con segunda canción válida → mismo participante, otra canción, `singing`; sin segunda canción → no está en `sungThisRound` y se pasa al siguiente.
  - Nadie tiene canción → `start` deja `waiting` con `reminder`; luego `addSong` → `spinning` automáticamente.
  - `paused` + `waiting` + `addSong` → sigue `waiting`; `resume` → `spinning`.
  - `postpone(B)` con A, B, C → próximo turno no es B; luego `postponed` limpio.
  - Fin de ronda: A, B cantaron, C sin canción → `next` inicia ronda 2 con `reminder: ['C']`.
- [ ] **Step 2: Correr** → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr** `npm test` → PASS (incluye Task 4).
- [ ] **Step 5: Commit** `feat: turn flow in reducer`

---

### Task 6: Vista pública, código de fiesta y llave de anfitrión

**Files:**
- Create: `src/lib/party/view.ts`, `src/lib/party/ids.ts`
- Test: `src/lib/party/view.test.ts`, `src/lib/party/ids.test.ts`

**Interfaces:**
- Produces:
```ts
interface PartyView extends Omit<PartyState, 'participants'> {
  participants: Omit<Participant, 'deviceId'>[];
  mine: string[];      // ids de participantes de este device
  amAdmin: boolean;    // algún participante mío es admin
}
toView(state: PartyState, deviceId: string | null): PartyView
generateCode(rng: () => number): string      // 4 letras del alfabeto de Global Constraints
newHostKey(): string                          // 32 bytes aleatorios en base64url
hashHostKey(key: string): Promise<string>     // SHA-256 hex (Web Crypto)
```
- [ ] **Step 1: Tests que fallan:** `toView` nunca incluye `deviceId` (buscar la cadena del deviceId en `JSON.stringify(view)` → no aparece); `mine`/`amAdmin` correctos para un device con dos participantes, uno admin; `toView(state, null)` → `mine: []`. `generateCode` con `rng` fijo → 4 letras, ninguna en `ILO`. `hashHostKey('abc')` = `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar.** **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat: public view, party code and host key`

---

### Task 7: Almacenamiento + servicio del servidor

**Files:**
- Create: `src/lib/server/store.ts`, `src/lib/server/memoryStore.ts`, `src/lib/server/service.ts`
- Test: `src/lib/server/service.test.ts`

**Interfaces:**
- Produces (`store.ts`):
```ts
interface StoredSession { state: PartyState; version: number; hostKeyHash: string }
interface SessionStore {
  create(code: string, hostKeyHash: string, state: PartyState): Promise<boolean>; // false si el código ya existe
  load(code: string): Promise<StoredSession | null>;
  save(code: string, state: PartyState, expectedVersion: number): Promise<boolean>; // false si la versión cambió
}
interface CatalogEntry { videoId: string; title: string; channel: string; thumbnail: string; timesPicked: number; valid: boolean }
interface CatalogStore {
  search(normalizedQuery: string, limit: number): Promise<CatalogEntry[]>; // válidos, por timesPicked desc
  upsert(entry: Omit<CatalogEntry, 'timesPicked' | 'valid'>): Promise<void>; // valid = true
  recordPick(videoId: string): Promise<void>;
  markInvalid(videoIds: string[]): Promise<void>;
}
normalize(text: string): string // minúsculas, sin acentos, espacios colapsados
mutateSession(store: SessionStore, code: string, fn: (s: StoredSession) => Result, maxRetries?: number /* 5 */): Promise<Result | { ok: false; error: 'not_found' }>
```
- Produces (`service.ts`), con `Deps = { sessions: SessionStore; catalog: CatalogStore; notify: (code: string) => Promise<void>; checkVideo: typeof checkVideo; now: () => number; rng: () => number; newId: () => string }`:
```ts
createParty(deps): Promise<{ code: string; hostKey: string }>          // reintenta si el código existe
getView(deps, code, deviceId: string | null): Promise<PartyView | null>
dispatch(deps, code, action: PartyAction, creds: { hostKey?: string; deviceId?: string }): Promise<Result>
addSong(deps, code, creds, input: { participantId: string; link?: string; videoId?: string }):
  Promise<Result | { ok: false; error: 'bad_link' | 'not_embeddable' | 'not_found' | 'network' }>
revalidateUpcoming(deps, code, hostKey: string): Promise<void>
searchCatalog(deps, q: string): Promise<CatalogEntry[]>                  // q < 2 chars → []
```
`dispatch`: actor = `host` si `hashHostKey(hostKey)` coincide; si no, `device` con `deviceId`; sin ninguno → `forbidden`. Tras `ok` llama `notify(code)`. Si la acción es `videoFailed`, antes de aplicarla llama `catalog.markInvalid([turn.song.videoId])`. `addSong`: obtiene ID con `parseYouTubeId(link)` o `videoId`; `checkVideo`; si falla `not_embeddable|not_found` → `catalog.markInvalid`; si ok → `catalog.upsert` + `catalog.recordPick` + `dispatch addSong`. `revalidateUpcoming`: para cada participante elegible (no cantó esta ronda), revisa su primera canción válida con `checkVideo` (en paralelo); las que den `not_embeddable|not_found` (no `network`) → `catalog.markInvalid` + `dispatch markInvalid` con actor `system`.

- [ ] **Step 1: Tests que fallan** (con `memoryStore` y `checkVideo` falso):
  - `createParty` → `getView` da `status:'lobby'`; con host key correcta `dispatch setCountdown` OK; con una llave incorrecta → `forbidden`.
  - **Review Focus 4:** memory store configurado para fallar `save` la primera vez (conflicto) → `dispatch` reintenta y el resultado incluye ambos cambios de dos `addSong` concurrentes (`Promise.all`).
  - `addSong` con link pegado válido → canción en cola, catálogo con `timesPicked: 1`; mismo video por otro → `timesPicked: 2`.
  - `addSong` con `'hola'` → `bad_link`; video `not_embeddable` → error y no queda en cola.
  - `searchCatalog(deps, 'BIKINA')` encuentra `'La Bikina (Karaoke)'`; `'canción'` encuentra `'Cancion de amor'`.
  - `revalidateUpcoming` marca `invalid` la primera canción de un candidato cuyo video ahora da 404; un `network` no marca nada.
  - `notify` se llama una vez por `dispatch` exitoso y ninguna en error.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar** `memoryStore` (con opción `failNextSaves: number`) y `service.ts`. **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat: server service with optimistic store`

---

### Task 8: Supabase + rutas API

**Files:**
- Create: `supabase/migrations/0001_init.sql`, `src/lib/server/supabaseStore.ts`, `src/lib/server/notify.ts`, `src/lib/server/deps.ts`
- Create rutas: `src/app/api/parties/route.ts` (POST crear), `src/app/api/parties/[code]/route.ts` (GET vista `?device=`), `src/app/api/parties/[code]/actions/route.ts` (POST `{action, hostKey?, deviceId?}`), `src/app/api/parties/[code]/songs/route.ts` (POST `{participantId, link?|videoId?, deviceId}`), `src/app/api/parties/[code]/revalidate/route.ts` (POST `{hostKey}`), `src/app/api/catalog/route.ts` (GET `?q=`)
- Test: `src/app/api/routes.test.ts`

**Interfaces:**
- Consumes: `service.ts` (Task 7).
- Produces: cada ruta exporta su handler construido por `makeHandlers(getDeps)` para poder probar con dependencias en memoria. Respuestas: éxito `200 {view}` (o `{code, hostKey}` al crear, `{results}` en catálogo); errores `4xx {error: <código>}` con `forbidden→403`, `not_found→404`, `stale→409`, resto `→400`; `network→502`.
- Canal Realtime: `party:<CODE>`, evento `changed`, sin datos.

Migración:
```sql
create extension if not exists pg_trgm;
create table sessions (code text primary key, host_key_hash text not null, state jsonb not null,
  version int not null default 0, updated_at timestamptz not null default now());
create table catalog (video_id text primary key, title text not null, channel text not null,
  thumbnail text not null, search_text text not null, times_picked int not null default 0,
  valid boolean not null default true, source text not null default 'user', checked_at timestamptz not null default now());
create index catalog_search on catalog using gin (search_text gin_trgm_ops);
alter table sessions enable row level security; alter table catalog enable row level security;
```
`save` = `update ... set state, version = version+1 where code = $1 and version = $2` y verificar filas afectadas. `search` = `ilike '%q%'` sobre `search_text` (= `normalize(title + ' ' + channel)`). `notify` usa el cliente con service role: `channel('party:'+code).httpSend('changed', {})` (o `send` si la versión del SDK no tiene `httpSend`).

- [ ] **Step 1: Tests que fallan** (rutas con deps en memoria): POST crear → 200 con `code` de 4 letras; GET vista inexistente → 404; acción con turnId viejo → 409; acción sin credenciales → 403; `songs` con link basura → 400 `{error:'bad_link'}`; `catalog?q=b` → `{results: []}`.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar** rutas, `supabaseStore`, `notify`, `deps`. **Step 4: Correr** → PASS; `npm run build` → éxito.
- [ ] **Step 5: Verificación contra Supabase real** (requiere que el usuario cree el proyecto y llene `.env.local`; si no está, marcar el paso como pendiente y seguir): aplicar migración en el SQL editor; `npm run dev`; `curl -X POST localhost:3000/api/parties` → `{code, hostKey}`; `curl localhost:3000/api/parties/<code>` → vista `lobby`.
- [ ] **Step 6: Commit** `feat: supabase store and API routes`

---

### Task 9: Celular — unirse, varias personas, buscar/pegar, mi lista

**Files:**
- Create: `src/lib/client/identity.ts`, `src/lib/client/useParty.ts`, `src/lib/client/api.ts`, `src/app/s/[code]/page.tsx` y componentes en `src/app/s/[code]/` (`JoinForm.tsx`, `SingerTabs.tsx`, `SongPicker.tsx`, `MyQueue.tsx`, `TurnStatus.tsx`)
- Test: `src/lib/client/turnStatus.test.ts`

**Interfaces:**
- Produces:
```ts
getDeviceId(): string                       // uuid en localStorage 'karaoke:device'
getHostKey(code: string): string | null; setHostKey(code: string, key: string): void // 'karaoke:host:<CODE>'
useParty(code: string): { view: PartyView | null; error: string | null; refresh: () => void }
  // fetch inicial; suscripción broadcast 'party:<CODE>' → refresh; sondeo cada 5 s; refresh en 'visibilitychange' visible
api.action(code, action, creds); api.addSong(code, body); api.searchCatalog(q); api.revalidate(code, hostKey)
turnStatus(view: PartyView, participantId: string):
  | { kind: 'singing' } | { kind: 'up_next' } | { kind: 'sung_this_round' }
  | { kind: 'no_songs' } | { kind: 'waiting'; eligibleCount: number }
```
- [ ] **Step 1: Tests que fallan** para `turnStatus`: participante con el turno en `countdown`/`singing` → `singing`; en `spinning` → `up_next`; en `sungThisRound` → `sung_this_round`; sin canciones válidas → `no_songs`; resto → `waiting` con número de otros elegibles.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar** `turnStatus` → PASS.
- [ ] **Step 4: Implementar la UI del celular:**
  - Sin participantes míos → `JoinForm` (nombre). Con participantes → `SingerTabs` arriba (pestaña por cada uno de `mine` + "＋ Agregar otro participante").
  - `SongPicker`: campo de búsqueda (debounce 250 ms a `/api/catalog`) con resultados (miniatura, título, canal, botón "Apartar"); debajo "¿No la encuentras?" con botón "Abrir YouTube" (URL de Global Constraints, `target="_blank"`) y campo "Pegar link" + botón "Agregar". Mensajes de error: `bad_link` → "Ese link no parece de un video de YouTube"; `not_embeddable` → "Ese video no se puede reproducir aquí, prueba otro"; `not_found` → "Ese video no existe"; `queue_full` → "Ya tienes 10 canciones"; `duplicate` → "Ya tienes esa canción"; `network` → "No pudimos revisar el video, intenta de nuevo".
  - `MyQueue`: lista numerada con flechas ↑↓ (`reorderQueue`) y borrar; canciones `invalid` en gris con "Este video ya no funciona".
  - `TurnStatus` con textos: "🎤 ¡Te toca!", "¡Prepárate, sigues!", "Ya cantaste esta ronda", "Aparta una canción para entrar a la ruleta", "Faltan unos N turnos".
  - Celular solo muestra el texto de turno; nunca el video.
- [ ] **Step 5: Verificación manual (Review Focus 5):** `npm run dev`, abrir `/s/<code>` en dos navegadores; en uno agregar canción y ver que el otro se actualiza en <2 s. Cortar red en DevTools 20 s, agregar desde el otro, restaurar → el primero se actualiza solo (sondeo/visibilidad).
- [ ] **Step 6: Commit** `feat: phone view`

---

### Task 10: Celular — modo administrador

**Files:**
- Create: `src/app/s/[code]/AdminPanel.tsx`
- Modify: `src/app/s/[code]/page.tsx`

**Interfaces:**
- Consumes: `api.action`, `PartyView.amAdmin`.

- [ ] **Step 1: Implementar** pestaña "Administrar" visible solo si `view.amAdmin`: turno actual (nombre + canción) con botones "Saltar canción" (`skip`), "Pausar"/"Reanudar"; lista de todos los participantes con su cola (reordenar ↑↓, borrar canción), botón "Posponer" (`postpone`) y "Quitar" (`removeParticipant`, con confirmación "¿Quitar a X de la fiesta?").
- [ ] **Step 2: Verificación manual:** con un participante hecho admin (vía `curl` a `actions` con la host key, `setAdmin`), saltar canción desde el celular → la vista cambia en otro navegador; device no admin no ve la pestaña y un `curl` con su deviceId a `skip` → 403.
- [ ] **Step 3: Commit** `feat: phone admin panel`

---

### Task 11: Pantalla grande (TV)

**Files:**
- Create: `src/lib/party/director.ts`, `src/lib/sound/applause.ts`, `src/app/page.tsx` (inicio), `src/app/tv/[code]/page.tsx` y componentes en `src/app/tv/[code]/` (`Lobby.tsx`, `Roulette.tsx`, `Countdown.tsx`, `Player.tsx`, `Celebration.tsx`, `StatusBar.tsx`, `HostControls.tsx`, `ResumeGate.tsx`)
- Test: `src/lib/party/director.test.ts`

**Interfaces:**
- Produces:
```ts
const SPIN_MS = 5000, CELEBRATE_MS = 5000;
directorAction(view: PartyView, phaseSeenAt: number, now: number): PartyAction | null
  // phaseSeenAt = hora LOCAL en que la TV vio por primera vez el par (status, turn?.id)
playApplause(ctx: AudioContext, durationMs?: number /* 4000 */): void
```
- [ ] **Step 1: Tests que fallan** para `directorAction`: `paused` → `null` siempre; `spinning` a 4999 ms → `null`, a 5000 → `{type:'beginCountdown', turnId}`; `countdown` con `countdownSeconds: 10` a 10000 ms → `startSong`; `celebrating` a 5000 → `next`; `singing`, `lobby`, `waiting` → `null`.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar** → PASS.
- [ ] **Step 4: Implementar la TV:**
  - `/` → botón "Crear fiesta" → `POST /api/parties`, guarda host key, navega a `/tv/<code>`. Si la TV no tiene host key de ese código → mensaje "Esta pantalla no es la anfitriona de la fiesta".
  - `Lobby`: QR grande (`qrcode.react`, URL `${origin}/s/<code>`), código en letras grandes, participantes (clic → "Hacer administrador"/"Quitar admin"), selector de cuenta regresiva (3–60), botón "Empezar fiesta" (desbloquea audio: crea `AudioContext` y luego `start`).
  - Bucle director: cada 250 ms evalúa `directorAction`; si da acción, la envía una vez por (status, turnId) e ignora 409.
  - `Roulette` (spinning): rueda con los nombres de `turn.candidates` que gira ~5 s y se detiene en el elegido; luego "Sigue: NOMBRE" + título.
  - `Countdown`: número grande decreciente + "Sigue: NOMBRE — canción". Si hay `reminder` → "¡X, Y, elijan canción! 🎵".
  - `Player` (singing): YouTube IFrame API a pantalla completa con `turn.song.videoId`, `autoplay`; `onStateChange ENDED` → `songEnded`; `onError` (2, 5, 100, 101, 150) → `videoFailed`. Al entrar en `singing` llama `api.revalidate` una vez por turno. `paused` → `pauseVideo()`/`playVideo()`.
  - `Celebration`: `playApplause` + overlay ~5 s con multitud de emojis animados (🙌👏🎉🥳) saltando y confeti CSS, texto "¡Bravo, NOMBRE!".
  - `waiting`: "Esperando canciones… Escanea el QR y aparta una 🎤" + QR + `reminder`.
  - `StatusBar` (siempre, discreto, abajo): QR pequeño + código, "Ronda N", "Faltan: nombres".
  - `HostControls` (aparecen al mover el mouse): Pausar/Reanudar, Saltar, cuenta regresiva, lista con hacer admin/quitar.
  - `ResumeGate`: si la TV carga con `status !== 'lobby'`, muestra botón "Continuar" a pantalla completa (desbloquea audio) y luego retoma según el estado.
- [ ] **Step 5: Verificación manual** (`npm run dev`, TV en una ventana, dos celulares simulados): crear fiesta, unir 3 participantes (uno en un mismo navegador como segundo cantante), apartar canciones pegando links reales de karaoke, Empezar → ruleta → cuenta de 10 s → video → al terminar (adelantar el video al final) aplausos + porras → siguiente ruleta. Recargar la TV a media canción → "Continuar" retoma. Pegar un video con inserción desactivada → rechazado al apartar.
- [ ] **Step 6: Commit** `feat: TV view`

---

### Task 12: Publicar en Vercel y prueba de fiesta

**Files:**
- Create: `README.md` (pasos de configuración en español)

- [ ] **Step 1: README** con: crear proyecto Supabase, correr `supabase/migrations/0001_init.sql`, copiar URL/anon/service role a `.env.local` y a Vercel, `vercel deploy`.
- [ ] **Step 2: El usuario** crea los proyectos y variables (el agente no tiene sus cuentas) y despliega.
- [ ] **Step 3: Prueba en producción:** TV en la laptop, 2+ celulares reales escaneando el QR por datos móviles y por WiFi; correr una ronda completa con 3 participantes.
- [ ] **Step 4: Commit** `docs: setup guide`
