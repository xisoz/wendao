export function canSpeak(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeech(): void {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
}

export function speakName(
  fullName: string,
  scenario: "call" | "intro",
  kind: "baby" | "company",
  onDone?: () => void,
): boolean {
  if (!canSpeak()) return false;
  window.speechSynthesis.cancel();
  const text =
    scenario === "call"
      ? fullName
      : kind === "baby"
        ? `大家好，我叫${fullName}。`
        : `你好，这里是${fullName}。`;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = 0.88;
  const voices = window.speechSynthesis.getVoices?.() ?? [];
  const zhVoice =
    voices.find((v) => v.lang === "zh-CN") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("zh"));
  if (zhVoice) utterance.voice = zhVoice;
  utterance.onend = () => onDone?.();
  utterance.onerror = () => onDone?.();
  window.speechSynthesis.speak(utterance);
  return true;
}
