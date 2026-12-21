export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakText(
  text: string,
  onEndOrOptions?: (() => void) | {
    rate?: number;
    pitch?: number;
    onEnd?: () => void;
    onError?: () => void;
  }
): void {
  if (!isSpeechSupported()) {
    if (typeof onEndOrOptions === 'object' && onEndOrOptions?.onError) {
      onEndOrOptions.onError();
    }
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    let onEndCallback: (() => void) | undefined;
    let onErrorCallback: (() => void) | undefined;

    if (typeof onEndOrOptions === 'function') {
      onEndCallback = onEndOrOptions;
    } else if (onEndOrOptions && typeof onEndOrOptions === 'object') {
      utterance.rate = onEndOrOptions.rate ?? 1.0;
      utterance.pitch = onEndOrOptions.pitch ?? 1.0;
      onEndCallback = onEndOrOptions.onEnd;
      onErrorCallback = onEndOrOptions.onError;
    }

    if (onEndCallback) {
      utterance.onend = () => onEndCallback?.();
    }
    if (onErrorCallback) {
      utterance.onerror = () => onErrorCallback?.();
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    if (typeof onEndOrOptions === 'object' && onEndOrOptions?.onError) {
      onEndOrOptions.onError();
    }
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {}
}
