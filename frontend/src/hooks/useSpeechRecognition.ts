'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createSpeechRecognition, isSpeechSupported } from '@/lib/speech';

export interface SpeechChunk {
  transcript: string;
  isFinal: boolean;
}

interface UseSpeechRecognitionOptions {
  lang: string;
  continuous?: boolean;
  onFinal?: (transcript: string) => void;
  onInterim?: (transcript: string) => void;
}

export function useSpeechRecognition({
  lang,
  continuous = false,
  onFinal,
  onInterim,
}: UseSpeechRecognitionOptions) {
  const [supported] = useState(() => isSpeechSupported());
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognition | null>(null);
  const wantListen = useRef(false);
  const onFinalRef = useRef(onFinal);
  const onInterimRef = useRef(onInterim);

  onFinalRef.current = onFinal;
  onInterimRef.current = onInterim;

  const stop = useCallback(() => {
    wantListen.current = false;
    try {
      recRef.current?.stop();
    } catch {
      /* already stopped */
    }
    setListening(false);
  }, []);

  const start = useCallback(() => {
    if (!supported) {
      setError('Speech recognition is not available in this browser. Use Chrome or Edge, or pick a language from the list.');
      return;
    }
    setError(null);
    wantListen.current = true;

    const rec = createSpeechRecognition();
    if (!rec) return;
    recRef.current?.abort();
    recRef.current = rec;
    rec.lang = lang;
    rec.continuous = continuous;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onend = () => {
      setListening(false);
      if (wantListen.current && continuous) {
        try {
          rec.start();
        } catch {
          wantListen.current = false;
        }
      }
    };
    rec.onerror = (ev) => {
      if (ev.error === 'aborted' || ev.error === 'no-speech') return;
      setError(
        ev.error === 'not-allowed'
          ? 'Microphone permission was denied. Allow the mic, or select a language manually.'
          : `Speech recognition error: ${ev.error}`,
      );
      wantListen.current = false;
      setListening(false);
    };
    rec.onresult = (ev) => {
      let interim = '';
      let finalText = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const result = ev.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) finalText += piece;
        else interim += piece;
      }
      if (interim.trim()) onInterimRef.current?.(interim.trim());
      if (finalText.trim()) onFinalRef.current?.(finalText.trim());
    };

    try {
      rec.start();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the microphone.');
      wantListen.current = false;
    }
  }, [supported, lang, continuous]);

  useEffect(() => () => {
    wantListen.current = false;
    recRef.current?.abort();
  }, []);

  return { supported, listening, error, start, stop };
}
