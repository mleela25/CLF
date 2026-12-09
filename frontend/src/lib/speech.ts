import type { Language } from '@/types';
import { LANGUAGE_LABELS, LANGUAGE_NATIVE_NAMES, SUPPORTED_LANGUAGES } from '@/types';

export const SPEECH_BCP47: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
  te: 'te-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  ur: 'ur-IN',
  gu: 'gu-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  or: 'or-IN',
  pa: 'pa-IN',
  as: 'as-IN',
  sa: 'hi-IN',
};

const LANGUAGE_ALIASES: Array<{ needle: string; code: Language }> = [
  { needle: 'assamese', code: 'as' },
  { needle: 'অসমীয়া', code: 'as' },
  { needle: 'bengali', code: 'bn' },
  { needle: 'bangla', code: 'bn' },
  { needle: 'বাংলা', code: 'bn' },
  { needle: 'english', code: 'en' },
  { needle: 'gujarati', code: 'gu' },
  { needle: 'ગુજરાતી', code: 'gu' },
  { needle: 'hindi', code: 'hi' },
  { needle: 'हिन्दी', code: 'hi' },
  { needle: 'हिंदी', code: 'hi' },
  { needle: 'kannada', code: 'kn' },
  { needle: 'ಕನ್ನಡ', code: 'kn' },
  { needle: 'malayalam', code: 'ml' },
  { needle: 'മലയാളം', code: 'ml' },
  { needle: 'marathi', code: 'mr' },
  { needle: 'मराठी', code: 'mr' },
  { needle: 'odia', code: 'or' },
  { needle: 'oriya', code: 'or' },
  { needle: 'ଓଡ଼ିଆ', code: 'or' },
  { needle: 'punjabi', code: 'pa' },
  { needle: 'ਪੰਜਾਬੀ', code: 'pa' },
  { needle: 'sanskrit', code: 'sa' },
  { needle: 'संस्कृतम्', code: 'sa' },
  { needle: 'संस्कृत', code: 'sa' },
  { needle: 'tamil', code: 'ta' },
  { needle: 'தமிழ்', code: 'ta' },
  { needle: 'telugu', code: 'te' },
  { needle: 'తెలుగు', code: 'te' },
  { needle: 'urdu', code: 'ur' },
  { needle: 'اردو', code: 'ur' },
];

LANGUAGE_ALIASES.sort((a, b) => b.needle.length - a.needle.length);

export function isSpeechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function parseSpokenLanguage(utterance: string): Language | null {
  const raw = utterance.trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  for (const { needle, code } of LANGUAGE_ALIASES) {
    if (lower.includes(needle.toLowerCase()) || raw.includes(needle)) {
      return code;
    }
  }

  const compact = lower.replace(/[^a-z]/g, '');
  for (const code of SUPPORTED_LANGUAGES) {
    if (compact === code) return code;
  }

  return null;
}

export function languageDisplayName(code: Language): string {
  return `${LANGUAGE_NATIVE_NAMES[code]} · ${LANGUAGE_LABELS[code]}`;
}

export function createSpeechRecognition(): SpeechRecognition | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ctor) return null;
  return new Ctor();
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && Boolean(window.speechSynthesis);
}

export function loadSpeechVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);
  return new Promise((resolve) => {
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    window.setTimeout(done, 800);
  });
}

export function pickBestVoice(lang: Language, voices?: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined') return null;
  const list = voices && voices.length > 0 ? voices : window.speechSynthesis.getVoices();
  const bcp = SPEECH_BCP47[lang].toLowerCase();
  const prefix = bcp.split('-')[0];
  const ranked = list
    .map((voice) => {
      const vl = (voice.lang || '').toLowerCase();
      let score = 0;
      if (vl === bcp) score += 12;
      else if (vl.startsWith(`${prefix}-`)) score += 7;
      else if (vl === prefix) score += 5;
      if (/neural|natural|premium|enhanced/i.test(voice.name)) score += 10;
      if (/google/i.test(voice.name)) score += 6;
      if (/microsoft|apple|siri/i.test(voice.name)) score += 4;
      if (voice.localService) score += 1;
      return { voice, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  return ranked[0]?.voice ?? null;
}

function splitSpeakChunks(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?।؟!])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let buf = '';
  for (const part of parts.length > 0 ? parts : [text]) {
    if (`${buf} ${part}`.trim().length > 180) {
      if (buf) chunks.push(buf);
      buf = part;
    } else {
      buf = buf ? `${buf} ${part}` : part;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

export function stopSpeaking() {
  if (typeof window === 'undefined') return;
  window.speechSynthesis.cancel();
}

export function speakNaturally(
  text: string,
  lang: Language,
  opts?: {
    rate?: number;
    volume?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (message: string) => void;
  },
): () => void {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    opts?.onError?.('Speech synthesis is not available in this browser.');
    return () => undefined;
  }
  const clean = text.trim();
  if (!clean) {
    opts?.onError?.('Nothing to speak.');
    return () => undefined;
  }

  window.speechSynthesis.cancel();
  const chunks = splitSpeakChunks(clean);
  const voice = pickBestVoice(lang);
  let index = 0;
  let cancelled = false;

  const speakNext = () => {
    if (cancelled || index >= chunks.length) {
      if (!cancelled) opts?.onEnd?.();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = SPEECH_BCP47[lang];
    utterance.rate = opts?.rate ?? 0.95;
    utterance.pitch = 1;
    utterance.volume = opts?.volume ?? 1;
    if (voice) utterance.voice = voice;
    if (index === 0) utterance.onstart = () => opts?.onStart?.();
    utterance.onend = () => {
      index += 1;
      speakNext();
    };
    utterance.onerror = (ev) => {
      if (cancelled || ev.error === 'canceled' || ev.error === 'interrupted') return;
      opts?.onError?.(`Speech playback failed (${ev.error}).`);
      opts?.onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  };

  speakNext();
  return () => {
    cancelled = true;
    window.speechSynthesis.cancel();
  };
}

declare global {
  interface Window {
    SpeechRecognition?: { new (): SpeechRecognition };
    webkitSpeechRecognition?: { new (): SpeechRecognition };
  }

  interface SpeechRecognition extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    start: () => void;
    stop: () => void;
    abort: () => void;
    onaudiostart: ((this: SpeechRecognition, ev: Event) => void) | null;
    onaudioend: ((this: SpeechRecognition, ev: Event) => void) | null;
    onend: ((this: SpeechRecognition, ev: Event) => void) | null;
    onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => void) | null;
    onnomatch: ((this: SpeechRecognition, ev: Event) => void) | null;
    onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => void) | null;
    onsoundstart: ((this: SpeechRecognition, ev: Event) => void) | null;
    onsoundend: ((this: SpeechRecognition, ev: Event) => void) | null;
    onspeechstart: ((this: SpeechRecognition, ev: Event) => void) | null;
    onspeechend: ((this: SpeechRecognition, ev: Event) => void) | null;
    onstart: ((this: SpeechRecognition, ev: Event) => void) | null;
  }

  interface SpeechRecognitionEvent extends Event {
    resultIndex: number;
    results: SpeechRecognitionResultList;
  }

  interface SpeechRecognitionErrorEvent extends Event {
    error: string;
    message: string;
  }
}
