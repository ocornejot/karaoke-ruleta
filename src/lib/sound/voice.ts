export interface VoiceLike {
  name: string;
  lang: string;
}

const lang = (v: VoiceLike) => v.lang.toLowerCase().replace('_', '-');

/** Voz para anunciar: español de México, luego la de Google, luego cualquier español. */
export function pickVoice<V extends VoiceLike>(voices: V[]): V | null {
  return (
    voices.find((v) => lang(v).startsWith('es-mx')) ??
    voices.find((v) => v.name.includes('Google') && lang(v).startsWith('es')) ??
    voices.find((v) => lang(v).startsWith('es')) ??
    null
  );
}
