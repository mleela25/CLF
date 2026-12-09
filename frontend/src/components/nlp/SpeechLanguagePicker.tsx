'use client';

import { useCallback, useState } from 'react';
import { Loader2, Mic, MicOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fetchLanguageDetection } from '@/lib/api';
import { parseSpokenLanguage, SPEECH_BCP47 } from '@/lib/speech';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useI18nCtx } from '@/providers/I18nProvider';
import type { Language } from '@/types';
import { LANGUAGE_FLAGS, LANGUAGE_NATIVE_NAMES } from '@/types';

interface SpeechLanguagePickerProps {
  value: Language;
  onChange: (lang: Language, source: 'speech' | 'detect' | 'select') => void;
  compact?: boolean;
  className?: string;
}

export function SpeechLanguagePicker({
  value,
  onChange,
  compact = false,
  className,
}: SpeechLanguagePickerProps) {
  const { lang: uiLang } = useI18nCtx();
  const [heard, setHeard] = useState('');
  const [resolving, setResolving] = useState(false);

  const applyUtterance = useCallback(
    async (transcript: string) => {
      setHeard(transcript);
      const parsed = parseSpokenLanguage(transcript);
      if (parsed) {
        onChange(parsed, 'speech');
        return;
      }
      setResolving(true);
      try {
        const det = await fetchLanguageDetection(transcript);
        if (det?.language) onChange(det.language as Language, 'detect');
      } catch {
        /* keep current language */
      } finally {
        setResolving(false);
      }
    },
    [onChange],
  );

  const { supported, listening, error, start, stop } = useSpeechRecognition({
    lang: SPEECH_BCP47[uiLang] || 'en-IN',
    continuous: false,
    onInterim: setHeard,
    onFinal: (text) => {
      void applyUtterance(text);
    },
  });

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <button
        type="button"
        onClick={() => (listening ? stop() : start())}
        disabled={!supported || resolving}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-xl border transition-all',
          compact ? 'h-10 w-10 px-0' : 'h-10 px-3',
          listening
            ? 'border-neon-cyan/50 bg-neon-cyan/15 text-neon-cyan shadow-glow-cyan/40'
            : 'border-white/10 bg-white/5 text-muted-foreground hover:text-white hover:bg-white/10',
        )}
        title={supported ? 'Speak your preferred language' : 'Speech not supported in this browser'}
      >
        {resolving ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : listening ? (
          <MicOff className="w-4 h-4" />
        ) : (
          <Mic className="w-4 h-4" />
        )}
        {!compact && (
          <span className="text-xs font-medium">
            {listening ? 'Listening… say a language' : 'Speak language'}
          </span>
        )}
      </button>
      {(heard || error) && !compact && (
        <p className={cn('text-[11px] leading-snug', error ? 'text-red-400' : 'text-muted-foreground')}>
          {error || (
            <>
              Heard: “{heard}”
              {value && (
                <span className="ml-1 text-neon-cyan">
                  {LANGUAGE_FLAGS[value]} {LANGUAGE_NATIVE_NAMES[value]}
                </span>
              )}
            </>
          )}
        </p>
      )}
    </div>
  );
}
