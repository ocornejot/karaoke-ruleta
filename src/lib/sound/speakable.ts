/** El texto que la voz sí debe leer: sin emojis ni banderas, con los espacios limpios. */
export function speakable(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}‍︎️⃣]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
