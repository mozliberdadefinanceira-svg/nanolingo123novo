export type AudioKeyPart = { text: string; lang: string; slow?: boolean };

/** Stable key shared by the audio generator and the browser player. Slow playback reuses the normal recording. */
export const audioKey = (parts: AudioKeyPart[]) =>
  JSON.stringify(parts.map((part) => [part.text, part.lang]));
