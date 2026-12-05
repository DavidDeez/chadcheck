/**
 * Lightweight zero-cost browser Voice Coach using the Web Speech API.
 * Cancels stale utterances and throttles prompts so voice guidance stays calm and clear.
 */

let lastSpokenText = "";
let lastSpokenAt = 0;

export function speakCoach(
  text: string,
  options?: { enabled?: boolean; force?: boolean; minIntervalMs?: number }
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (options?.enabled === false) return;

  const now = Date.now();
  const minInterval = options?.minIntervalMs ?? 2400;
  if (!options?.force) {
    if (text === lastSpokenText && now - lastSpokenAt < 5000) return;
    if (now - lastSpokenAt < minInterval) return;
  }

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.04;
    utter.pitch = 1.0;
    utter.volume = 0.95;
    utter.lang = "en-US";
    window.speechSynthesis.speak(utter);
    lastSpokenText = text;
    lastSpokenAt = now;
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}

export function stopVoiceCoach(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
  lastSpokenText = "";
}
