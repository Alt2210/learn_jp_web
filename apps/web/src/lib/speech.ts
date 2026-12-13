import { useApp } from '../api';
export function speakJapanese(
  text: string,
  rate = Number(localStorage.getItem('settings.speechRate') || '.5') * 2,
) {
  if (!('speechSynthesis' in window)) {
    useApp.getState().notify('Không phát được âm thanh trên trình duyệt này.');
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  u.rate = rate;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('ja'));
  if (voice) u.voice = voice;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
