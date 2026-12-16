# Karaoke Ruleta — Tanda 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add failure notices, real sounds plus an announcer voice, "podrían seguir", tops, dedications, emoji reactions, and optional star ratings to Karaoke Ruleta.

**Architecture:**
- **Party core:** all rules live in the pure reducer (`applyAction`) and in pure helpers under `src/lib/party`, tested with Vitest.
- **Reactions:** they use the normal actions endpoint. The service skips the generic `changed` broadcast for them and sends a `reaction` broadcast instead. Each reaction also keeps a short list (`turn.recent`) in state, so memory mode (polling) shows them too; the TV dedupes by id.
  - Deviation from the spec, on purpose: there is no separate `/reactions` route, and the phone batches taps every ~1 s instead of the server batching in memory. Same effect, and it works on Vercel, where instances do not share memory.
- **Sounds:** static mp3s in `public/sounds`. The voice uses the browser's `speechSynthesis`.

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind v4, Vitest, Supabase Realtime (broadcast), Web Audio / speechSynthesis.

**Spec:** `docs/superpowers/specs/2026-12-16-karaoke-tanda-2-design.md` (base: `docs/superpowers/specs/2026-12-16-karaoke-design.md`)

## Global Constraints

- **Language:**
  - All UI copy is in Spanish (Mexico).
  - Code identifiers are in English, matching the existing code.
- **No YouTube quota:** titles come from oEmbed only, which is free.
- **Nothing covers the lyrics:**
  - Floating reactions stay inside the left and right ~12% strips of the screen.
  - There are at most ~30 on screen at once.
- **Ratings:**
  - Off by default (`settings.ratingsEnabled = false`).
  - One vote per device, 1–5.
  - The singer's own device cannot rate.
  - Who voted what is never exposed. The view shows only the average, the count, and `myRating`.
- **Voice:**
  - Says **only the name**, energetic (rate ≈ 1.15, pitch ≈ 1.2).
  - Voice preference: es-MX → "Google español" → any `es-*` → silent.
  - It can be switched off at any time (`settings.announcerVoice`, default true) from the TV lobby, the TV host controls, and an admin phone.
- **Sounds:**
  - Spin: `redoble.mp3` (5 s).
  - Announce: voice, then `anuncio.mp3` ~0.7 s later.
  - End: `final.mp3` (7 s).
- **Failed video:**
  - The song goes back to the **front** of that person's queue marked `invalid`. It is dropped only if the queue is full (10).
  - `lastFailure` is shown on the TV for ~6 s and on that person's phone until they dismiss it or add a song.
- **Dedication:** optional, at most 60 characters after trim.
- **Tops:**
  - "Quién ha cantado más": the top 3, counting performances that were not skipped.
  - "Presentación más reaccionada".
  - "Mejor calificada": minimum 2 votes, only when ratings are on.
  - There is never a "worst" list.
- **Upgrading state:** existing stored states without the new fields must load with defaults.
- **Commits:** end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Reaction write contention:** many phones react at once, so `mutateSession` hits version conflicts. The reaction may be lost (`stale`), but the TV must never error and the song must keep playing. Test: 6 retries exhausted gives `stale`, and the state is unchanged.
2. **A stale `rate` or `react` after the turn ended:** an action with an old `turnId`, or sent while spinning, returns `stale` and must not touch history.
3. **Failed song with a full queue:** with 10 songs already in the queue, the failed song is not re-added and `lastFailure` is still set.
4. **Singer removed during the celebration:** the history entry still gets the singer's name, which comes from `turn.singerName`.
5. **States without the new fields:** `toView`, and `applyAction` on a state that lacks `settings`, `history` or `lastFailure`, must not crash.

---

### Task 1: State model, upgrade, settings, dedication

**Files:**
- Modify: `src/lib/party/types.ts`, `src/lib/party/reducer.ts`, `src/lib/party/testkit.ts`
- Test: `src/lib/party/reducer.tanda2.test.ts`

**Interfaces — Produces:**
- `Song.dedication?: string`
- `Turn` gains:
  - `singerName: string`
  - `reactions: number`
  - `recent: Reaction[]`
  - `ratings: Record<string, number>`
- `interface Reaction { id: string; emoji: string }`
- `const REACTION_EMOJIS = ['👏','🔥','❤️','😂','🌹','🎉'] as const`
- `PartyState` gains:
  - `settings: { ratingsEnabled: boolean; announcerVoice: boolean }`
  - `history: Performance[]`
  - `lastFailure: { participantId: string; title: string; at: number } | null`
- `interface Performance { turnId: string; participantId: string; name: string; title: string; dedication?: string; reactions: number; ratingSum: number; ratingCount: number; skipped: boolean }`
- `MAX_DEDICATION = 60`, `MAX_RECENT = 30`
- Action `{ type: 'setSetting'; key: 'ratingsEnabled' | 'announcerVoice'; value: boolean }` (level `admin`)
- `addSong.song` may carry `dedication`
- `export function upgrade(s: PartyState): PartyState` fills missing fields with defaults. It is applied inside `applyAction` after `structuredClone`, and in `toView`.

- [ ] **Step 1: Write the failing tests**

```ts
it('upgrade fills defaults for an old state', () => {
  const old = party() as Partial<PartyState>;
  delete old.settings; delete old.history; delete old.lastFailure;
  const s = upgrade(old as PartyState);
  expect(s.settings).toEqual({ ratingsEnabled: false, announcerVoice: true });
  expect(s.history).toEqual([]);
  expect(s.lastFailure).toBeNull();
});
it('setSetting by admin toggles; by plain device is forbidden', () => {
  const s = party({ participants: [person('Ana', [], { isAdmin: true }), person('Beto')] });
  const r = applyAction(s, { type: 'setSetting', key: 'ratingsEnabled', value: true }, { kind: 'device', deviceId: 'dev-Ana' }, ctx());
  expect(r.ok && r.state.settings.ratingsEnabled).toBe(true);
  expect(applyAction(s, { type: 'setSetting', key: 'announcerVoice', value: false }, { kind: 'device', deviceId: 'dev-Beto' }, ctx())).toEqual({ ok: false, error: 'forbidden' });
});
it('addSong keeps a trimmed dedication and rejects one over 60 chars', () => {
  const s = party({ participants: [person('Ana')] });
  const add = (dedication: string) => applyAction(s, { type: 'addSong', participantId: 'Ana', song: { videoId: 'v1', title: 't', channel: 'c', thumbnail: '', dedication } }, { kind: 'device', deviceId: 'dev-Ana' }, ctx());
  const ok = add('  Para mi mamá ❤️ ');
  expect(ok.ok && ok.state.participants[0].queue[0].dedication).toBe('Para mi mamá ❤️');
  expect(add('x'.repeat(61))).toEqual({ ok: false, error: 'invalid' });
});
it('advance stores singerName and empty reaction/rating data on the turn', () => {
  const s = party({ participants: [person('Ana', [song('v1')])] });
  const r = applyAction(s, { type: 'start' }, { kind: 'host' }, ctx());
  expect(r.ok && r.state.turn).toMatchObject({ singerName: 'Ana', reactions: 0, recent: [], ratings: {} });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/party/reducer.tanda2.test.ts`. Expected: FAIL (`upgrade` is not exported or fields are missing).
- [ ] **Step 3: Implement.**
  - `initialState` gets the defaults.
  - `testkit.party()` includes them.
  - An empty dedication becomes `undefined`.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all pass, older tests included. If an older test now fails only because the turn has extra fields, fix it with `toMatchObject`.
- [ ] **Step 5:** Commit `feat(party): settings, dedication and state upgrade`.

### Task 2: Failed video keeps the song and records `lastFailure`

**Files:** Modify `src/lib/party/types.ts` and `src/lib/party/reducer.ts`; test `src/lib/party/reducer.tanda2.test.ts`.

**Interfaces — Produces:** action `{ type: 'dismissFailure' }`, level `any`. Allowed for an admin or for the device that owns `lastFailure.participantId`; anyone else gets `forbidden`.

- [ ] **Step 1: Failing tests.**
  - `videoFailed` puts the failed song at `queue[0]` with `invalid: true`, sets `lastFailure = { participantId, title, at: ctx.now }`, and leaves the rest of the behavior unchanged:
    - the next valid song of the same person plays (`singing`);
    - otherwise the turn advances.
  - With 10 songs already queued, the failed song is not re-added, but `lastFailure` is still set.
  - `dismissFailure`: the owner device clears it, another device gets `forbidden`, and an admin can also clear it.
  - `addSong` by the failed participant clears `lastFailure`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement in `reducer.ts`.**
  - Unshift the failed song before searching for the next valid one. The search skips invalid songs, so it is unaffected.
- [ ] **Step 4:** Run `npx vitest run`. Expected: PASS. Update the existing `videoFailed` test expectations about queue length, and ledger that as a Ruling.
- [ ] **Step 5:** Commit `feat(party): keep failed song in queue and record lastFailure`.

### Task 3: Reactions, ratings, history and the view

**Files:**
- Modify: `src/lib/party/types.ts`, `src/lib/party/reducer.ts`, `src/lib/party/view.ts`
- Test: `src/lib/party/reducer.tanda2.test.ts`, `src/lib/party/view.test.ts`

**Interfaces — Produces:**
- Action `{ type: 'react'; turnId: string; emojis: string[] }`, level `any`, device only.
  - Valid only while `singing`; otherwise `stale`.
  - Unknown emojis are dropped, and the list is capped at 20 per action; an empty result gives `invalid`.
  - Effects:
    - `turn.reactions += n`;
    - appends `{ id: ctx.newId(), emoji }` to `turn.recent`, keeping only the last `MAX_RECENT`.
- Action `{ type: 'rate'; turnId: string; stars: number }`, level `any`, device only.
  - Valid in `singing` or `celebrating`; otherwise `stale`.
  - Requires `settings.ratingsEnabled`; otherwise `invalid`.
  - `stars` must be an integer from 1 to 5; otherwise `invalid`.
  - A device that owns the singer gets `forbidden`.
  - Effect: `turn.ratings[deviceId] = stars`.
- History:
  - `next` pushes `Performance` with `skipped: false`.
  - `skip` while `singing` pushes `skipped: true`.
  - `name` comes from `turn.singerName`, and the sums come from `turn.ratings`.
- `PartyView.turn` replaces `ratings` with `{ ratingAvg: number | null; ratingCount: number; myRating: number | null }`. `PublicTurn` is exported from `view.ts`.

- [ ] **Step 1: Failing tests.**
  - `react` adds to the count and to `recent`; an unknown emoji gives `invalid`; `react` while spinning gives `stale`; 40 reactions keep `recent.length === 30`.
  - `rate`: it works when enabled; changing a vote overwrites it; it is `invalid` when disabled; the singer's device gets `forbidden`; `stars: 6` gives `invalid`.
  - After `songEnded` then `next`, `history[0]` matches `{ name: 'Ana', reactions: 3, ratingSum: 9, ratingCount: 2, skipped: false }`.
  - Removing the singer during `celebrating` and then calling `next` still records `name: 'Ana'`.
  - `toView(s, 'dev-Beto')` has no `ratings` key on the turn, `ratingAvg: 4.5`, and `myRating` for Beto. It does not crash on an old state.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(party): reactions, ratings and performance history`.

### Task 4: Pure helpers (tops, up-next, voice, batcher, LAN TV)

**Files:**
- Create: `src/lib/party/tops.ts`, `src/lib/party/upNext.ts`, `src/lib/sound/voice.ts`, `src/lib/client/batcher.ts`
- Modify: `src/lib/client/joinOrigin.ts`
- Tests: the matching `*.test.ts` files.

**Interfaces — Produces:**
- `tops(history: Performance[], ratingsEnabled: boolean)` returns:
  - `mostSung: { name: string; count: number }[]`: top 3 by non-skipped count, grouped by `participantId`, using the latest name;
  - `mostReacted: Performance | null`: the one with the most reactions, `null` if every count is 0;
  - `bestRated: (Performance & { avg: number }) | null`: needs `ratingCount >= 2`, and is `null` when ratings are off.
- `upNext(state: { participants; sungThisRound }, seed: string)` returns `{ participantId: string; name: string; title: string }[]`.
  - It lists eligible participants (not sung this round; if nobody is eligible, everyone with a valid song) with the title of their first valid song.
  - The shuffle is deterministic from `seed`, using mulberry32 over a string hash.
- `pickVoice(voices: { lang: string; name: string }[])` returns that voice or `null`. Order:
  1. `lang` starts with `es-MX` (case-insensitive, `_` or `-`);
  2. a name containing "Google" with `lang` starting with `es`;
  3. any `lang` starting with `es`;
  4. `null`.
- `createBatcher(send: (emojis: string[]) => void, intervalMs = 1000)` returns `{ push(emoji): void; flush(): void }`.
  - The first push sends immediately.
  - Later pushes inside the interval are buffered and sent together when it ends.
- `isLanTv(hostname: string, lanHost: string): boolean`: true only if `lanHost` is set and equals `hostname`.

- [ ] **Step 1: Failing tests, one per function.**
  - `tops`: the grouping, the 2-vote minimum, and `null` when ratings are off.
  - `upNext`: the same seed gives the same order; a different seed (over 6 people) gives a different order; it excludes people who sang; it excludes people with no valid song; it falls back to a new round.
  - `pickVoice`: the order above.
  - `createBatcher`: use `vi.useFakeTimers()`. 3 quick pushes send `['👏']` right away and `['🔥','❤️']` after 1 s.
  - `isLanTv`: the true case and the false cases.
- [ ] **Step 2:** Run the tests. Expected: FAIL (missing modules).
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: tops, up-next, voice picker, reaction batcher`.

### Task 5: Server — dedication input and the reaction broadcast

**Files:**
- Modify: `src/lib/server/service.ts`, `src/lib/server/handlers.ts`, `src/lib/server/notify.ts`, `src/lib/server/deps.ts`
- Tests: `src/lib/server/service.test.ts`, `src/lib/server/handlers.test.ts`

**Interfaces — Produces:**
- `Deps.notify: (code: string, event?: { name: 'reaction'; payload: { reactions: Reaction[] } }) => Promise<void>`. Without an event it sends `changed`, as today.
- In `dispatch`, a successful `react` calls `notify(code, { name: 'reaction', payload: { reactions: <the new Reaction items> } })`. It does **not** send the plain `changed`.
- `addSong(..., input: { participantId; link?; videoId?; dedication? })`. `handlers.songs` reads `body.dedication`.
- In the browser, `partyChannel` keeps the same channel, and the event name is `reaction`.

- [ ] **Step 1: Failing tests.**
  - The service test: a `react` dispatch calls `notify` once, with the `reaction` event and 2 items.
  - A songs handler test: `dedication` reaches the stored song.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** The notifier sends `channel.httpSend(event?.name ?? 'changed', event?.payload ?? {})`. Move the browser client into `src/lib/client/supabaseBrowser.ts` (`getBrowserClient()`) so the TV can subscribe to `reaction`.
- [ ] **Step 4:** Run `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(server): dedication input and reaction broadcast`.

### Task 6: Sounds and the announcer voice on the TV

**Files:**
- Create:
  - `public/sounds/redoble.mp3`, `public/sounds/final.mp3`, `public/sounds/anuncio.mp3`, `public/sounds/CREDITOS.md`
  - `src/lib/sound/sfx.ts`, `src/lib/sound/announcer.ts`
- Modify: `src/lib/party/director.ts` (`CELEBRATE_MS = 7000`), `src/lib/party/director.test.ts`, `src/app/tv/[code]/TvApp.tsx`

**Sound files:**
- `redoble.mp3` comes from BigSoundBank #2402.
- `final.mp3` is `final-mezcla-2-larga.mp3` from the scratchpad `escuchar/` folder.
- `anuncio.mp3` is `anuncio-mezcla.mp3` from the same folder.

**Interfaces — Produces:**
- `playSfx(ctx: AudioContext, name: 'redoble' | 'final' | 'anuncio'): Promise<void>`.
  - It fetches and decodes `/sounds/<name>.mp3` once and caches it.
  - On error it falls back to `playApplause` for `final`/`anuncio` and stays silent for `redoble`.
- `announce(name: string): void`.
  - It uses `speechSynthesis` with `pickVoice` (if voices are still loading, it waits for `voiceschanged` once, up to 1 s).
  - Text is `¡¡${name.toUpperCase()}!!`, `rate 1.15`, `pitch 1.2`.
  - It does nothing if there is no voice.

**TV behavior:**
- Entering `spinning`, once per turn id: `redoble`.
- Entering `countdown`, once per turn id: `announce(name)` if `settings.announcerVoice` is on, then `anuncio` 700 ms later.
- Entering `celebrating`: `final`. This replaces `playApplause`.

- [ ] **Step 1:** Update `director.test.ts` so `next` fires at 7000 ms and not at 6999. Run it. Expected: FAIL.
- [ ] **Step 2:** Change `CELEBRATE_MS`, copy the sound files, and write `CREDITOS.md` with the source numbers and CC0 licenses. Implement `sfx.ts`, `announcer.ts` and the TvApp effects.
- [ ] **Step 3:** Run `npx vitest run && npx tsc --noEmit && npx eslint src`. Expected: clean.
- [ ] **Step 4:** Commit `feat(tv): real sounds and announcer voice`.

### Task 7: TV screens

**Files:**
- Create in `src/app/tv/[code]/`: `UpNext.tsx`, `TopBoard.tsx`, `FloatingReactions.tsx`, `FailureNotice.tsx`, `LanWarning.tsx`
- Modify in the same folder: `TvApp.tsx`, `Lobby.tsx`, `Countdown.tsx`, `StatusBar.tsx`, `Celebration.tsx`, `HostControls.tsx`
- Modify: `src/app/globals.css` (a `float-up` keyframe)

**Behavior:**
- **LanWarning:** a full-width amber strip when `isLanTv(location.hostname, NEXT_PUBLIC_LAN_HOST)`.
- **FailureNotice:** shown for 6 s, measured from the moment the TV first sees a new `lastFailure.at`. Text: *"No se pudo reproducir «TÍTULO» de NOMBRE. YouTube no permite usar ese video fuera de su página."*
- **Dedication:** "🎁 TEXTO" in Countdown and in the StatusBar while someone sings.
- **UpNext:**
  - shown in the Lobby, in waiting, and beside the roulette while it spins;
  - seed `${round}|${sungThisRound.length}`;
  - lines read "Nombre — Título".
- **TopBoard:**
  - shown in waiting and in the Lobby (once there is history);
  - during the celebration, a "Va ganando…" line;
  - the Celebration shows "★ 4.6 · 8 votos" when ratings are on and `ratingCount > 0`.
- **FloatingReactions:**
  - mounted only while singing;
  - it subscribes to the `reaction` broadcast through `getBrowserClient()`, and also spawns from `view.turn.recent` items it has not seen yet;
  - it keeps a set of seen ids;
  - each emoji appears at a random x inside `[2%, 12%]` or `[88%, 98%]`, rises for about 3 s at `opacity ~0.75`;
  - at most 30 alive; extras are dropped;
  - ids already in `recent` at mount time are not spawned.
- **Lobby:** toggles "⭐ Calificaciones" and "🔊 Voz del anunciador".
- **HostControls:** a voice toggle.

- [ ] **Step 1: Implement.**
- [ ] **Step 2:** Run `npx tsc --noEmit && npx eslint src && npm run build`. Expected: clean.
- [ ] **Step 3:** Commit `feat(tv): up-next, tops, reactions, dedication and notices`.

### Task 8: Phone screens

**Files:**
- Create in `src/app/s/[code]/`: `ReactionBar.tsx`, `StarRating.tsx`, `UpNextList.tsx`, `TopTab.tsx`, `FailureBanner.tsx`
- Modify in the same folder: `PhoneApp.tsx`, `SongPicker.tsx`, `MyQueue.tsx`, `AdminPanel.tsx`
- Modify: `src/lib/client/api.ts` (`addSong` body gets `dedication?`)

**Behavior:**
- **SongPicker:** an optional field "Dedicada a… (opcional)", `maxLength=60`, sent with the song and cleared after a successful add.
- **MyQueue:** invalid songs show in red with "No se pudo reproducir".
- **FailureBanner:** in that participant's tab, with a ✕ that sends `dismissFailure`.
- **ReactionBar:**
  - shown while `singing`;
  - 6 large buttons, sent through `createBatcher` (`react` action);
  - a small local "pop" animation on tap.
- **StarRating:**
  - shown while `singing` or `celebrating` when ratings are on and the singer is not one of `mine`;
  - shows `myRating`;
  - a tap sends `rate`.
- **UpNextList:** a section "🎲 Podrían seguir" in the participant tab.
- **TopTab:** a new "🏆 Top" tab next to "⚙︎ Administrar", using `tops()`.
- **AdminPanel:** the two settings toggles.

- [ ] **Step 1: Implement.**
- [ ] **Step 2:** Run `npx tsc --noEmit && npx eslint src && npm run build`. Expected: clean.
- [ ] **Step 3:** Commit `feat(phone): reactions, ratings, dedication, up-next and top`.

### Task 9: End-to-end check and README

- [ ] **Step 1:** Extend the scratchpad e2e (TV at `localhost`, phone at the LAN join URL) to cover, with no page errors:
  1. add a song with a dedication;
  2. enable ratings;
  3. start the party;
  4. confirm the dedication appears in the countdown;
  5. while singing, the phone taps 3 reactions; within 6 s the TV's floating layer has at least 1 emoji;
  6. a second phone rates 5;
  7. `songEnded` via the API leads to a celebration showing "★ 5.0";
  8. after `next`, the phone's Top tab lists the singer.
- [ ] **Step 2:** Run `npx vitest run`, then `npm run build`, then the e2e. Expected: all green.
- [ ] **Step 3:** Update the README with the new features: the voice can be switched off, the ratings are optional, and the local-testing note about opening the TV at localhost. Commit `docs: tanda 2 in README`.
