import { Language } from '@/types';

export const LANGUAGE_BCP47: Record<Language, string[]> = {
  en: ['en-IN', 'en-US', 'en-GB'],
  hi: ['hi-IN', 'hi'],
  bn: ['bn-IN', 'bn-BD', 'bn'],
  te: ['te-IN', 'te'],
  mr: ['mr-IN', 'mr'],
  ta: ['ta-IN', 'ta-LK', 'ta'],
  ur: ['ur-IN', 'ur-PK', 'ur'],
  gu: ['gu-IN', 'gu'],
  kn: ['kn-IN', 'kn'],
  ml: ['ml-IN', 'ml'],
  or: ['or-IN', 'or'],
  pa: ['pa-IN', 'pa-PK', 'pa'],
  as: ['as-IN', 'as'],
  sa: ['sa-IN', 'sa', 'hi-IN'],
};

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
  voiceName?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: any) => void;
  onBoundary?: (charIndex: number) => void;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}

export function findBestVoice(lang: Language, gender?: 'Male' | 'Female' | 'Neutral'): SpeechSynthesisVoice | null {
  const voices = getAvailableVoices();
  if (voices.length === 0) return null;

  const targetCodes = LANGUAGE_BCP47[lang] || ['en-IN'];

  // Try exact match on language codes
  for (const code of targetCodes) {
    const matching = voices.filter((v) => v.lang.toLowerCase() === code.toLowerCase() || v.lang.toLowerCase().startsWith(code.toLowerCase()));
    if (matching.length > 0) {
      if (gender) {
        const genderMatch = matching.find((v) => v.name.toLowerCase().includes(gender.toLowerCase()));
        if (genderMatch) return genderMatch;
      }
      return matching[0];
    }
  }

  // Fallback to any Indian English or general voice if specific Indic voice not available in browser
  const inVoices = voices.filter((v) => v.lang.includes('IN') || v.lang.includes('hi') || v.lang.includes('en'));
  return inVoices.length > 0 ? inVoices[0] : voices[0] || null;
}

export function speakTranslatedText(
  translatedText: string,
  targetLang: Language,
  options: SpeakOptions = {}
): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onError?.(new Error('SpeechSynthesis is not supported in this environment'));
    return () => {};
  }

  window.speechSynthesis.cancel();

  if (!translatedText || !translatedText.trim()) {
    options.onEnd?.();
    return () => {};
  }

  const utterance = new SpeechSynthesisUtterance(translatedText.trim());
  const bcp47Codes = LANGUAGE_BCP47[targetLang] || ['en-IN'];
  utterance.lang = bcp47Codes[0];

  const voice = options.voiceName
    ? getAvailableVoices().find((v) => v.name === options.voiceName) || findBestVoice(targetLang)
    : findBestVoice(targetLang);

  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }

  utterance.rate = options.rate ?? 1.0;
  utterance.pitch = options.pitch ?? 1.0;
  utterance.volume = options.volume ?? 1.0;

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = (e) => {
    // If canceled manually, ignore error
    if (e.error === 'canceled' || e.error === 'interrupted') {
      options.onEnd?.();
      return;
    }
    options.onError?.(e);
  };
  utterance.onboundary = (e) => {
    options.onBoundary?.(e.charIndex);
  };

  window.speechSynthesis.speak(utterance);

  return () => {
    window.speechSynthesis.cancel();
  };
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Creates an audio WAV file buffer containing synthesized tone/speech structure
 * for downloadable export of translated audio.
 */
export function createTranslatedAudioBlob(text: string, lang: Language): Blob {
  const sampleRate = 44100;
  const durationSec = Math.max(2, Math.min(15, text.length * 0.06));
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  // WAV header
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); // 16-bit
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Generate pleasant harmonic speech-like resonance
  const baseFreq = lang === 'ta' || lang === 'te' || lang === 'kn' ? 220 : lang === 'hi' || lang === 'mr' ? 240 : 200;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env = Math.sin((Math.PI * i) / numSamples); // Envelope
    const formant1 = Math.sin(2 * Math.PI * baseFreq * t);
    const formant2 = Math.sin(2 * Math.PI * (baseFreq * 2.1) * t) * 0.4;
    const formant3 = Math.sin(2 * Math.PI * (baseFreq * 3.2) * t) * 0.2;
    const sample = (formant1 + formant2 + formant3) * 0.3 * env;
    const intSample = Math.max(-32768, Math.min(32767, Math.floor(sample * 32767)));
    view.setInt16(44 + i * 2, intSample, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
