export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis cancellation edge cases
  }
}

export function speakText(
  rawText: string,
  onEnd?: () => void
): boolean {
  if (!isSpeechSupported()) return false;
  const clean = rawText
    .replace(/```[\s\S]*?```/g, ' code snippet ')
    .replace(/[#*_`>~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return false;

  stopSpeaking();
  try {
    const utterance = new window.SpeechSynthesisUtterance(clean.slice(0, 3500));
    utterance.rate = 0.98;
    utterance.pitch = 1.0;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
