const SOURCES = {
  success: "/sounds/mixkit-modern-technology-select-3124.wav",
  error: "/sounds/mixkit-tech-break-fail-2947.wav",
} as const;

type SoundTone = keyof typeof SOURCES;

const players = new Map<SoundTone, HTMLAudioElement>();

/** Play the toast cue once per appearance; autoplay blocks are ignored. */
export function playToastSound(tone: SoundTone): void {
  if (typeof window === "undefined") return;

  let audio = players.get(tone);
  if (!audio) {
    audio = new Audio(SOURCES[tone]);
    audio.preload = "auto";
    audio.volume = 0.5;
    players.set(tone, audio);
  }

  audio.currentTime = 0;
  void audio.play().catch(() => {});
}
