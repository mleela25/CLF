'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Captions,
  Copy,
  Download,
  Languages,
  Link2,
  Loader2,
  Mic,
  MicOff,
  Radio,
  UploadCloud,
  Video,
} from 'lucide-react';
import { GlassPanel } from '@/components/layout/GlassPanel';
import { SpeechLanguagePicker } from '@/components/nlp/SpeechLanguagePicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchLiveCaption, fetchYouTubeTranscript, transcribeSpeech, transcribeVideo } from '@/lib/api';
import { SPEECH_BCP47 } from '@/lib/speech';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useI18nCtx } from '@/providers/I18nProvider';
import { cn } from '@/lib/utils';
import { generateTextSuggestions, improveTextInput } from '@/lib/text-quality';
import type { Language } from '@/types';
import { LANGUAGE_FLAGS, LANGUAGE_LABELS, LANGUAGE_NATIVE_NAMES, SUPPORTED_LANGUAGES } from '@/types';

interface DemoCue {
  id: number;
  start: number;
  end: number;
  text: string;
}

interface CaptionLine {
  id: string;
  at: string;
  sourceLang: Language;
  original: string;
  translated: string;
  interim?: boolean;
}

const DEMO_VIDEO = 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4';

const DEMO_LECTURE: DemoCue[] = [
  { id: 1, start: 0, end: 7, text: 'Welcome to this lecture on cross-lingual fairness in sentiment models for Indian languages.' },
  { id: 2, start: 7, end: 15, text: 'Transformer encoders such as IndicBERT, MuRIL, XLM-R and mBERT produce embeddings that we compare across languages.' },
  { id: 3, start: 15, end: 23, text: 'We fine-tune the ensemble, then run model prediction, cross-language comparison, and a fairness audit using CLFI.' },
  { id: 4, start: 23, end: 31, text: 'Bias analysis checks whether positive or negative sentiment is treated equally in Hindi, Tamil, Telugu and other Indic languages.' },
  { id: 5, start: 31, end: 40, text: 'Explainable AI methods including SHAP and LIME show which tokens drove each prediction before results reach the dashboard.' },
  { id: 6, start: 40, end: 52, text: 'Live classrooms can now stream speech, detect the lecture language automatically, and show translated subtitles in your preferred language.' },
];

function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
}

function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ClassroomTranslator() {
  const { lang: uiLang, setLang: setUiLang } = useI18nCtx();
  const [preferredLang, setPreferredLang] = useState<Language>(uiLang);
  const [sourceLang, setSourceLang] = useState<Language | 'auto'>('auto');
  const [mode, setMode] = useState<'video' | 'live'>('video');
  const [youtubeUrl, setYoutubeUrl] = useState('https://www.youtube.com/watch?v=aircAruvnKk');
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [useYoutube, setUseYoutube] = useState(false);
  const [ytCaptionSync, setYtCaptionSync] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeOriginal, setActiveOriginal] = useState('');
  const [activeTranslated, setActiveTranslated] = useState('');
  const [lines, setLines] = useState<CaptionLine[]>([]);
  const [translating, setTranslating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Dynamic cues populated from YouTube fetch or video transcription
  const [cues, setCues] = useState<DemoCue[]>(DEMO_LECTURE);
  const [maxDuration, setMaxDuration] = useState(52);
  const cacheRef = useRef<Map<string, { translated: string; source: Language }>>(new Map());
  const transcriptRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPreferredLang(uiLang);
  }, [uiLang]);

  const yt = useYoutube ? youtubeId(youtubeUrl) : null;

  useEffect(() => {
    if (!yt || !ytCaptionSync) return;
    setCurrentTime(0);
    const id = window.setInterval(() => {
      setCurrentTime((t) => {
        const next = t + 1;
        return next >= maxDuration ? maxDuration : next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [yt, ytCaptionSync, maxDuration]);

  const activeCue = useMemo(() => {
    if (!cues.length) return null;
    return cues.find((c) => currentTime >= c.start && currentTime < c.end) ?? cues[cues.length - 1];
  }, [currentTime, cues]);

  const dedupeLines = useCallback((next: CaptionLine[]) => {
    const seen = new Map<string, CaptionLine>();
    for (const line of next) {
      const key = `${line.at}|${line.sourceLang}|${line.original.trim()}`;
      if (!seen.has(key)) seen.set(key, line);
    }
    return Array.from(seen.values());
  }, []);

  const captionText = useCallback(
    async (text: string, forcedSource?: Language | 'auto') => {
      const srcHint = forcedSource && forcedSource !== 'auto' ? forcedSource : sourceLang === 'auto' ? undefined : sourceLang;
      const key = `${srcHint ?? 'auto'}|${preferredLang}|${text}`;
      const hit = cacheRef.current.get(key);
      if (hit) return hit;
      const result = await fetchLiveCaption(text, preferredLang, srcHint);
      const packed = { translated: result.translatedText, source: result.sourceLanguage };
      cacheRef.current.set(key, packed);
      return packed;
    },
    [preferredLang, sourceLang],
  );

  useEffect(() => {
    if (mode !== 'video' || !activeCue) return;
    let cancelled = false;
    setActiveOriginal(activeCue.text);
    setTranslating(true);
    void captionText(activeCue.text)
      .then((out) => {
        if (cancelled) return;
        setActiveTranslated(out.translated);
        setLines((prev) => {
          const id = `cue-${activeCue.id}-${preferredLang}`;
          const nextLine = {
            id,
            at: formatClock(activeCue.start),
            sourceLang: out.source,
            original: activeCue.text,
            translated: out.translated,
          } satisfies CaptionLine;
          if (prev.some((l) => l.id === id)) {
            return dedupeLines(prev.map((l) => (l.id === id ? { ...l, ...nextLine } : l)));
          }
          return dedupeLines([...prev, nextLine]).slice(-12);
        });
      })
      .catch(() => {
        if (!cancelled) setActiveTranslated(activeCue.text);
      })
      .finally(() => {
        if (!cancelled) setTranslating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCue, captionText, dedupeLines, mode, preferredLang]);

  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight, behavior: 'smooth' });
  }, [lines, activeTranslated]);

  const onPreferred = (code: Language, via: 'speech' | 'detect' | 'select') => {
    setPreferredLang(code);
    if (via === 'speech' || via === 'detect') setUiLang(code);
  };

  const appendLive = useCallback(
    async (text: string, interim: boolean) => {
      if (!text.trim()) return;
      if (interim) {
        setActiveOriginal(text);
        setLines((prev) => {
          const withoutInterim = prev.filter((l) => !l.interim);
          const nextInterim = {
            id: 'interim',
            at: formatClock(Date.now() / 1000),
            sourceLang: sourceLang === 'auto' ? 'en' : sourceLang,
            original: text,
            translated: '…',
            interim: true,
          } satisfies CaptionLine;
          return dedupeLines([...withoutInterim, nextInterim]).slice(-8);
        });
        return;
      }
      setTranslating(true);
      try {
        const out = await captionText(text);
        setActiveOriginal(text);
        setActiveTranslated(out.translated);
        setLines((prev) => {
          const rest = prev.filter((l) => !l.interim);
          const nextLine = {
            id: `live-${Date.now()}`,
            at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            sourceLang: out.source,
            original: text,
            translated: out.translated,
          } satisfies CaptionLine;
          return dedupeLines([...rest, nextLine]).slice(-12);
        });
      } catch {
        setActiveTranslated(text);
      } finally {
        setTranslating(false);
      }
    },
    [captionText, dedupeLines, sourceLang],
  );

  const speechLang = SPEECH_BCP47[sourceLang === 'auto' ? preferredLang : sourceLang] || 'en-IN';
  const liveSpeech = useSpeechRecognition({
    lang: sourceLang === 'auto' ? 'en-IN' : speechLang,
    continuous: true,
    onInterim: (t) => {
      if (mode === 'live') void appendLive(t, true);
    },
    onFinal: (t) => {
      if (mode === 'live') void appendLive(t, false);
    },
  });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    const nextUrl = URL.createObjectURL(file);
    setFileUrl(nextUrl);
    setFileName(file.name);
    setUseYoutube(false);
    setUploadError(null);
    setTranslating(true);
    setLines([]);
    setCues(DEMO_LECTURE);

    try {
      const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name);
      const result = isVideo
        ? await transcribeVideo(file, sourceLang === 'auto' ? undefined : sourceLang)
        : await transcribeSpeech(file, sourceLang === 'auto' ? undefined : sourceLang);

      const transcript = String(result?.transcript || '').trim();
      if (!transcript) {
        throw new Error('No transcript could be generated from the uploaded media.');
      }

      // Build cues from timed segments if available, else chunk the transcript
      let newCues: DemoCue[] = [];
      const segs: Array<{ id?: number; start: number; end: number; text: string }> = (result as any)?.segments || [];
      if (segs.length > 0) {
        newCues = segs.map((s, i) => ({
          id: i + 1,
          start: s.start,
          end: s.end,
          text: s.text,
        }));
      } else {
        // Chunk by sentence, assign 5s each
        const chunks = transcript.split(/(?<=[.!?।])\s+/).filter(Boolean);
        let t = 0;
        newCues = chunks.map((chunk, i) => {
          const dur = Math.max(4, Math.min(10, chunk.split(' ').length * 0.4));
          const cue: DemoCue = { id: i + 1, start: t, end: t + dur, text: chunk };
          t += dur;
          return cue;
        });
      }
      setCues(newCues.length > 0 ? newCues : DEMO_LECTURE);
      const dur = newCues.length ? newCues[newCues.length - 1].end + 1 : 52;
      setMaxDuration(dur);

      const mapped = await Promise.all(
        newCues.map(async (cue, index) => {
          const out = await captionText(cue.text, sourceLang === 'auto' ? undefined : sourceLang);
          return {
            id: `upload-${index}-${cue.text.slice(0, 12)}`,
            at: formatClock(cue.start),
            sourceLang: out.source,
            original: cue.text,
            translated: out.translated,
          } satisfies CaptionLine;
        }),
      );

      setActiveOriginal(transcript);
      setActiveTranslated(mapped[mapped.length - 1]?.translated || transcript);
      setLines(mapped);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to transcribe the uploaded media.';
      setUploadError(message);
      setLines([]);
      setActiveOriginal('');
      setActiveTranslated('');
    } finally {
      setTranslating(false);
    }
  };

  const quality = useMemo(() => improveTextInput(activeOriginal || activeTranslated || ''), [activeOriginal, activeTranslated]);
  const transcriptText = lines
    .filter((l) => !l.interim)
    .map((l) => `[${l.at}] (${l.sourceLang}→${preferredLang})\n${l.original}\n${l.translated}`)
    .join('\n\n');
  const transcriptSuggestions = useMemo(() => generateTextSuggestions(activeOriginal || activeTranslated || ''), [activeOriginal, activeTranslated]);

  const copyTranscript = async () => {
    await navigator.clipboard.writeText(transcriptText || activeTranslated);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const downloadTranscript = () => {
    const blob = new Blob([transcriptText || `${activeOriginal}\n${activeTranslated}`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `classroom_captions_${preferredLang}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadYouTubeTranscript = async (url: string) => {
    const parsed = youtubeId(url);
    if (!parsed) {
      setUploadError('Please enter a valid YouTube URL.');
      return;
    }
    setUseYoutube(true);
    setFileUrl(null);
    setYtCaptionSync(true);
    setUploadError(null);
    setTranslating(true);
    setLines([]);
    setCues(DEMO_LECTURE);
    try {
      const result = await fetchYouTubeTranscript(url, sourceLang === 'auto' ? undefined : sourceLang);
      const transcript = String(result?.transcript || '').trim();
      if (!transcript) {
        throw new Error('No captions could be recovered from the provided YouTube URL.');
      }

      // Build cues from timed segments if available, else chunk the transcript
      let newCues: DemoCue[] = [];
      const segs: Array<{ id?: number; start: number; end: number; text: string }> = (result as any)?.segments || [];
      if (segs.length > 0) {
        newCues = segs.map((s, i) => ({
          id: i + 1,
          start: s.start,
          end: s.end,
          text: s.text,
        }));
      } else {
        const chunks = transcript.split(/(?<=[.!?।])\s+/).filter(Boolean);
        let t = 0;
        newCues = chunks.map((chunk, i) => {
          const dur = Math.max(4, Math.min(12, chunk.split(' ').length * 0.5));
          const cue: DemoCue = { id: i + 1, start: t, end: t + dur, text: chunk };
          t += dur;
          return cue;
        });
      }
      setCues(newCues.length > 0 ? newCues : DEMO_LECTURE);
      const dur = newCues.length ? newCues[newCues.length - 1].end + 1 : 52;
      setMaxDuration(dur);
      setCurrentTime(0);

      const mapped = await Promise.all(
        newCues.map(async (cue, index) => {
          const out = await captionText(cue.text, sourceLang === 'auto' ? undefined : sourceLang);
          return {
            id: `yt-${index}-${cue.text.slice(0, 12)}`,
            at: formatClock(cue.start),
            sourceLang: out.source,
            original: cue.text,
            translated: out.translated,
          } satisfies CaptionLine;
        }),
      );
      setActiveOriginal(transcript);
      setActiveTranslated(mapped[mapped.length - 1]?.translated || transcript);
      setLines(mapped);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch the YouTube transcript.';
      setUploadError(message);
      setLines([]);
      setActiveOriginal('');
      setActiveTranslated('');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="space-y-4">
      <GlassPanel
        title="Preferred language"
        description="Speak the language name, or select it. Lecture audio is translated into this language."
      >
        <div className="flex flex-col lg:flex-row lg:items-end gap-4">
          <div className="flex-1">
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Subtitle / transcript language</label>
            <select
              value={preferredLang}
              onChange={(e) => onPreferred(e.target.value as Language, 'select')}
              className="neon-input"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_FLAGS[l]} {LANGUAGE_NATIVE_NAMES[l]} ({LANGUAGE_LABELS[l]})
                </option>
              ))}
            </select>
          </div>
          <SpeechLanguagePicker value={preferredLang} onChange={onPreferred} />
          <div className="flex-1">
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Lecture language</label>
            <select
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value as Language | 'auto')}
              className="neon-input"
            >
              <option value="auto">Auto-detect from speech / text</option>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_FLAGS[l]} {LANGUAGE_NATIVE_NAMES[l]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          Try saying “Tamil”, “Hindi”, “తెలుగు”, or “I want Malayalam”. The live caption box on the right always follows this choice.
        </p>
      </GlassPanel>

      <Tabs value={mode} onValueChange={(v) => setMode(v as 'video' | 'live')}>
        <TabsList className="grid grid-cols-2 w-full max-w-md">
          <TabsTrigger value="video" className="gap-1.5">
            <Video className="w-4 h-4" /> Educational video
          </TabsTrigger>
          <TabsTrigger value="live" className="gap-1.5">
            <Radio className="w-4 h-4" /> Live class
          </TabsTrigger>
        </TabsList>

        <TabsContent value="video" className="mt-4">
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 mb-4">
            <div className="xl:col-span-2 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*"
                className="hidden"
                onChange={(e) => onFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-white/15 p-5 text-left hover:border-neon-purple/40 hover:bg-white/[0.03] transition-all"
              >
                <UploadCloud className="w-5 h-5 text-neon-cyan mb-2" />
                <p className="text-sm font-medium">{fileName || 'Upload lecture video or audio'}</p>
                <p className="text-xs text-muted-foreground mt-1">MP4, WebM, MOV, MP3 — plays beside live subtitles</p>
              </button>
              <div className="flex gap-2">
                <Input
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                />
                <Button
                  variant="glass"
                  onClick={() => {
                    const parsed = youtubeId(youtubeUrl);
                    if (parsed) {
                      void loadYouTubeTranscript(youtubeUrl);
                    }
                    setUseYoutube(Boolean(parsed));
                    setFileUrl(null);
                    setYtCaptionSync(Boolean(parsed));
                  }}
                >
                  <Link2 className="w-4 h-4" />
                </Button>
              </div>
              {quality.hasIssues && (
                <div className="rounded-xl border border-neon-amber/30 bg-neon-amber/10 p-2 text-xs text-neon-amber">
                  Auto-corrected text: {quality.corrected}
                </div>
              )}
              {uploadError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300">
                  {uploadError}
                </div>
              )}
            </div>
            <div className="xl:col-span-3 text-xs text-muted-foreground leading-relaxed">
              Demo lectures use a timed script about the IndicBERT / MuRIL / XLM-R / mBERT ensemble, fairness audit, and SHAP/LIME
              explainability. Uploaded files play in the same player; captions stay aligned to the lecture clock.
            </div>
          </div>
        </TabsContent>

        <TabsContent value="live" className="mt-4">
          <GlassPanel>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <Button
                className={cn(liveSpeech.listening && '!from-neon-cyan !to-neon-blue')}
                onClick={() => (liveSpeech.listening ? liveSpeech.stop() : liveSpeech.start())}
                disabled={!liveSpeech.supported}
              >
                {liveSpeech.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {liveSpeech.listening ? 'Stop live captions' : 'Start live class captions'}
              </Button>
              <Badge variant={liveSpeech.listening ? 'success' : 'outline'}>
                {liveSpeech.listening ? 'Capturing lecture speech' : 'Microphone idle'}
              </Badge>
              {liveSpeech.error && <p className="text-xs text-red-400">{liveSpeech.error}</p>}
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Point the microphone at the teacher, or join while the class plays through speakers. Each spoken sentence is
              language-detected and translated into {LANGUAGE_NATIVE_NAMES[preferredLang]}.
            </p>
          </GlassPanel>
        </TabsContent>
      </Tabs>

      {transcriptSuggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {transcriptSuggestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setActiveOriginal(item);
                setActiveTranslated(item);
              }}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-muted-foreground hover:border-neon-purple/40 hover:text-white"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-4 items-stretch">
        <GlassPanel padding="none" className="overflow-hidden">
          <div className="relative bg-black aspect-video">
            {yt ? (
              <iframe
                title="Lecture video"
                className="absolute inset-0 w-full h-full"
                src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                ref={videoRef}
                className="absolute inset-0 w-full h-full object-contain"
                src={fileUrl || DEMO_VIDEO}
                controls
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              />
            )}
            <div className="absolute left-3 right-3 bottom-12 rounded-xl bg-black/75 border border-white/10 px-3 py-2 text-center pointer-events-none">
              <p className="text-[10px] uppercase tracking-wide text-neon-cyan mb-1">
                {LANGUAGE_FLAGS[preferredLang]} Live subtitle · {LANGUAGE_NATIVE_NAMES[preferredLang]}
              </p>
              <p className="text-sm text-white leading-snug">
                {translating && !activeTranslated ? 'Translating…' : activeTranslated || activeOriginal || 'Play the lecture to generate captions.'}
              </p>
            </div>
          </div>
        </GlassPanel>

        <GlassPanel
          title="Transcription"
          description={`${LANGUAGE_FLAGS[preferredLang]} ${LANGUAGE_NATIVE_NAMES[preferredLang]} · real-time translation`}
          right={
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={copyTranscript} title="Copy">
                <Copy className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={downloadTranscript} title="Download">
                <Download className="w-4 h-4" />
              </Button>
            </div>
          }
          className="h-full"
        >
          <div className="flex items-center gap-2 mb-3">
            <Captions className="w-4 h-4 text-neon-purple" />
            <Badge variant="info" className="!text-[10px]">
              <Languages className="w-3 h-3 mr-1" />
              {sourceLang === 'auto' ? 'Auto-detect' : sourceLang.toUpperCase()} → {preferredLang.toUpperCase()}
            </Badge>
            {translating && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
            {copied && <span className="text-[10px] text-neon-green">Copied</span>}
          </div>
          <div
            ref={transcriptRef}
            className="h-[380px] overflow-y-auto rounded-2xl border border-white/10 bg-black/30 p-3 space-y-3"
          >
            {lines.length === 0 && (
              <p className="text-sm text-muted-foreground p-4">
                Captions appear here as the video plays or as the live class is spoken. Original lecture text is kept above the
                translation.
              </p>
            )}
            {lines.map((line) => (
              <motion.div
                key={line.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  'rounded-xl border px-3 py-2.5',
                  line.interim ? 'border-white/10 bg-white/[0.03] opacity-70' : 'border-white/10 bg-white/[0.04]',
                )}
              >
                <p className="text-[10px] text-muted-foreground mb-1">
                  {line.at} · {LANGUAGE_FLAGS[line.sourceLang]} {line.sourceLang.toUpperCase()}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">{line.original}</p>
                <p className="text-sm text-white mt-1.5 leading-relaxed">{line.translated}</p>
              </motion.div>
            ))}
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
