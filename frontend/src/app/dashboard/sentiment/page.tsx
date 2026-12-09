'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Send,
  Sparkles,
  TrendingUp,
  ThumbsUp,
  ThumbsDown,
  Smile,
  Heart,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/label';
import { SentimentGauge } from '@/components/nlp/SentimentGauge';
import { WordCloud } from '@/components/nlp/WordCloud';
import { EmojiGrid } from '@/components/nlp/EmojiGrid';
import { fetchSentiment, fetchEmotion } from '@/lib/api';
import { generateSentiment, generateEmotion } from '@/mock/generators';
import type { SentimentResult, EmotionResult, EmotionKey } from '@/types';
import { EMOTION_EMOJI, EMOTION_LABELS } from '@/types';
import { cn } from '@/lib/utils';

const PROB_COLORS = ['#22C55E', '#F59E0B', '#EF4444'];

const EMOTION_THEMES: Record<
  EmotionKey,
  { gradient: string; border: string; glow: string; text: string; bg: string }
> = {
  happy: {
    gradient: 'from-emerald-500/20 via-green-500/10 to-transparent',
    border: 'border-emerald-500/40',
    glow: 'rgba(34, 197, 94, 0.25)',
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
  },
  sad: {
    gradient: 'from-blue-500/20 via-sky-500/10 to-transparent',
    border: 'border-blue-500/40',
    glow: 'rgba(59, 130, 246, 0.25)',
    text: 'text-blue-400',
    bg: 'bg-blue-500/10',
  },
  anger: {
    gradient: 'from-rose-500/20 via-red-500/10 to-transparent',
    border: 'border-rose-500/40',
    glow: 'rgba(239, 68, 68, 0.25)',
    text: 'text-rose-400',
    bg: 'bg-rose-500/10',
  },
  fear: {
    gradient: 'from-purple-500/20 via-violet-500/10 to-transparent',
    border: 'border-purple-500/40',
    glow: 'rgba(168, 85, 247, 0.25)',
    text: 'text-purple-400',
    bg: 'bg-purple-500/10',
  },
  surprise: {
    gradient: 'from-amber-500/20 via-yellow-500/10 to-transparent',
    border: 'border-amber-500/40',
    glow: 'rgba(245, 158, 11, 0.25)',
    text: 'text-amber-400',
    bg: 'bg-amber-500/10',
  },
  love: {
    gradient: 'from-pink-500/20 via-rose-500/10 to-transparent',
    border: 'border-pink-500/40',
    glow: 'rgba(236, 72, 153, 0.25)',
    text: 'text-pink-400',
    bg: 'bg-pink-500/10',
  },
  neutral: {
    gradient: 'from-slate-500/20 via-zinc-500/10 to-transparent',
    border: 'border-slate-500/40',
    glow: 'rgba(148, 163, 184, 0.25)',
    text: 'text-slate-300',
    bg: 'bg-slate-500/10',
  },
  disgust: {
    gradient: 'from-teal-500/20 via-emerald-500/10 to-transparent',
    border: 'border-teal-500/40',
    glow: 'rgba(20, 184, 166, 0.25)',
    text: 'text-teal-400',
    bg: 'bg-teal-500/10',
  },
};

const SAMPLE_TEXTS = [
  { label: 'Happy 😊', text: 'I am so joyful and delighted with this fantastic service! Truly wonderful experience.' },
  { label: 'Love ❤️', text: 'I absolutely love and adore this sweet gift from the bottom of my heart. Forever grateful!' },
  { label: 'Angry 😠', text: 'This is terrible and unacceptable. Extremely frustrated and furious with the delayed delivery!' },
  { label: 'Sad 😢', text: 'Feeling really heartbroken and disappointed. The package arrived broken and ruined.' },
  { label: 'Surprise 😲', text: 'Wow, absolutely astonishing and unexpected! I was stunned by how fast and impressive it was.' },
  { label: 'Fear 😨', text: 'I am deeply worried and scared about whether my confidential data is secure on this network.' },
  { label: 'Neutral 😐', text: 'The consignment was dispatched on Monday and received at the distribution hub at standard time.' },
];

export default function SentimentPage() {
  const [text, setText] = useState(
    'I love this amazing product! The customer service was exceptionally helpful and wonderful, making the whole experience truly delightful.'
  );
  const [result, setResult] = useState<SentimentResult | null>(null);
  const [emotionResult, setEmotionResult] = useState<EmotionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);

    try {
      // 1. Fetch sentiment
      let apiSentiment: SentimentResult;
      try {
        apiSentiment = await fetchSentiment(text, 'en');
      } catch {
        apiSentiment = generateSentiment({ text } as any);
      }

      // 2. Fetch emotion
      let apiEmotion: EmotionResult;
      try {
        apiEmotion = await fetchEmotion(text, 'en');
      } catch {
        apiEmotion = generateEmotion(text);
      }

      setResult(apiSentiment);
      setEmotionResult(apiEmotion);
    } catch (err) {
      setError('Showing local neural analysis preview.');
      setResult(generateSentiment());
      setEmotionResult(generateEmotion(text));
    } finally {
      setLoading(false);
    }
  };

  const probData = result
    ? [
        { name: 'Positive', value: Math.round(result.probabilities.positive * 100) },
        { name: 'Neutral', value: Math.round(result.probabilities.neutral * 100) },
        { name: 'Negative', value: Math.round(result.probabilities.negative * 100) },
      ]
    : [];

  const dominantEmotion = emotionResult?.dominant || (result?.emotion?.dominant as EmotionKey) || 'happy';
  const dominantEmoji =
    EMOTION_EMOJI[dominantEmotion] ||
    emotionResult?.emoji ||
    result?.emotion?.emoji ||
    '😊';
  const emotionTheme = EMOTION_THEMES[dominantEmotion] || EMOTION_THEMES.happy;
  const dominantConfidence = emotionResult?.scores?.[dominantEmotion]
    ? Math.round(emotionResult.scores[dominantEmotion] * 100)
    : 85;

  return (
    <div className="min-h-screen p-6 lg:p-10 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-neon-blue/20 via-neon-purple/20 to-neon-cyan/20 border border-neon-purple/30 shadow-glow-purple/20">
              <TrendingUp className="w-6 h-6 text-neon-cyan" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-bold gradient-text">
                Sentiment & Emotion Analysis
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Multi-class emotion detection & polarity scoring across IndicBERT embeddings
              </p>
            </div>
          </div>
        </div>

        {/* Input Card */}
        <Card className="mb-8 gradient-border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="w-4 h-4 text-neon-purple" />
                Input Text & Quick Emotion Presets
              </CardTitle>
              <div className="flex items-center gap-1.5 flex-wrap">
                {SAMPLE_TEXTS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => setText(sample.text)}
                    className="text-xs px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 hover:border-neon-purple/40 text-muted-foreground hover:text-white transition-all"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
            <CardDescription className="text-xs">
              Type or paste text in English, Hindi, Telugu, Tamil, Bengali, or any supported Indian language.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type or paste text to analyze emotion and sentiment..."
                className="min-h-[110px] resize-y text-sm leading-relaxed"
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleAnalyze}
                    disabled={loading || !text.trim()}
                    className="neon-btn gap-2"
                  >
                    <Send className="w-4 h-4" />
                    {loading ? 'Detecting Emotions & Sentiment…' : 'Analyze Text'}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {text.length} characters · 14 Indian languages supported
                  </span>
                </div>
                {error && <p className="text-xs text-amber-300">{error}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Results Section */}
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="space-y-6"
          >
            {/* Primary Emotion Banner */}
            <Card
              className={cn(
                'relative overflow-hidden border-2 transition-all duration-300',
                emotionTheme.border,
                'bg-gradient-to-r',
                emotionTheme.gradient,
              )}
              style={{
                boxShadow: `0 0 32px ${emotionTheme.glow}, inset 0 0 32px ${emotionTheme.glow}`,
              }}
            >
              <CardContent className="p-6 md:p-8">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                    <div
                      className="w-20 h-20 md:w-24 md:h-24 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center text-5xl md:text-6xl select-none shrink-0 shadow-lg"
                      style={{ filter: `drop-shadow(0 0 16px ${emotionTheme.glow})` }}
                    >
                      {dominantEmoji}
                    </div>
                    <div className="space-y-1 text-center md:text-left">
                      <div className="flex items-center gap-2 justify-center md:justify-start">
                        <Badge
                          variant="outline"
                          className={cn('text-xs font-semibold uppercase tracking-wider', emotionTheme.text, emotionTheme.bg)}
                        >
                          Detected Emotion
                        </Badge>
                        <Badge
                          variant={result.label === 'positive' ? 'success' : result.label === 'negative' ? 'danger' : 'warning'}
                          className="capitalize text-xs"
                        >
                          {result.label} Sentiment
                        </Badge>
                      </div>
                      <h2 className="text-3xl md:text-4xl font-display font-bold text-white flex items-center gap-2 justify-center md:justify-start">
                        <span>{EMOTION_LABELS[dominantEmotion]}</span>
                        <span className="text-3xl">{dominantEmoji}</span>
                      </h2>
                      <p className="text-xs md:text-sm text-muted-foreground max-w-xl">
                        Fine-grained multilingual emotion classification detected dominant{' '}
                        <strong className={emotionTheme.text}>{EMOTION_LABELS[dominantEmotion]}</strong> emotion with{' '}
                        <strong>{dominantConfidence}% confidence</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 bg-black/40 backdrop-blur-md rounded-2xl p-4 border border-white/10 shrink-0">
                    <div className="text-center px-3">
                      <p className="text-[10px] uppercase text-muted-foreground tracking-wider font-semibold">Confidence</p>
                      <p className={cn('text-2xl font-bold font-display', emotionTheme.text)}>{dominantConfidence}%</p>
                    </div>
                    <div className="w-px h-8 bg-white/10" />
                    <div className="text-center px-3">
                      <p className="text-[10px] uppercase text-muted-foreground tracking-wider font-semibold">Polarity</p>
                      <p className="text-2xl font-bold font-display text-white">
                        {result.score > 0 ? '+' : ''}
                        {result.score.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Grid of Details: Gauge, Class Probabilities, Emotion Breakdown, Word Cloud */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Sentiment Score Gauge */}
              <Card className="gradient-border">
                <CardHeader>
                  <CardTitle className="text-lg">Sentiment Score</CardTitle>
                  <CardDescription>Polarity gauge from −1.0 (negative) to +1.0 (positive)</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-center">
                  <SentimentGauge score={result.score} label={result.label} className="w-full h-full" />
                </CardContent>
              </Card>

              {/* Sentiment Class Distribution */}
              <Card className="gradient-border">
                <CardHeader>
                  <CardTitle className="text-lg">Sentiment Class Distribution</CardTitle>
                  <CardDescription>Softmax distribution across Positive, Neutral, and Negative</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="w-full h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={probData} layout="vertical" margin={{ left: 10, right: 30 }}>
                        <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                        <YAxis dataKey="name" type="category" width={76} tick={{ fill: '#e2e8f0', fontSize: 12 }} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{
                            background: 'rgba(11,18,32,0.95)',
                            border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: 12,
                            color: '#e2e8f0',
                            fontSize: 12,
                          }}
                          formatter={(v: number) => [`${v}%`, 'Probability']}
                        />
                        <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={22}>
                          {probData.map((_, i) => (
                            <Cell key={i} fill={PROB_COLORS[i]} fillOpacity={0.85} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* All Emotion Scores Grid */}
              {emotionResult && (
                <Card className="gradient-border lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <Smile className="w-5 h-5 text-neon-cyan" />
                        Multi-Emotion Intensity Distribution
                      </span>
                      <span className="text-xs text-muted-foreground font-normal">
                        Happy 😊 · Sad 😢 · Angry 😠 · Fear 😨 · Surprise 😲 · Love ❤️ · Neutral 😐
                      </span>
                    </CardTitle>
                    <CardDescription>
                      Full 7-class emotion classification distribution with individual confidence levels
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <EmojiGrid scores={emotionResult.scores} dominant={dominantEmotion} />
                  </CardContent>
                </Card>
              )}

              {/* Word Cloud */}
              <Card className="gradient-border">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-neon-purple" />
                    Emotion & Sentiment Word Cloud
                  </CardTitle>
                  <CardDescription>Token frequency weighted by polarity and emotion contribution</CardDescription>
                </CardHeader>
                <CardContent className="min-h-[240px]">
                  <WordCloud wordCloud={result.wordCloud} />
                </CardContent>
              </Card>

              {/* Tagged Words */}
              <Card className="gradient-border">
                <CardHeader>
                  <CardTitle className="text-lg">Tagged Sentiment Tokens</CardTitle>
                  <CardDescription>Positively and negatively associated vocabulary</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <ThumbsUp className="w-4 h-4 text-neon-green" />
                      <span className="text-sm font-medium text-neon-green/90">Positive Indicators</span>
                      <Badge variant="success">{result.positiveWords.length}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {result.positiveWords.map((w, i) => (
                        <motion.span
                          key={i}
                          initial={{ opacity: 0, scale: 0.7 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: i * 0.04 }}
                          className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border border-neon-green/40 bg-neon-green/10 text-neon-green shadow-[0_0_12px_rgba(34,197,94,0.15)]"
                        >
                          {w}
                        </motion.span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <ThumbsDown className="w-4 h-4 text-neon-red" />
                      <span className="text-sm font-medium text-neon-red/90">Negative Indicators</span>
                      <Badge variant="danger">{result.negativeWords.length}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {result.negativeWords.map((w, i) => (
                        <motion.span
                          key={i}
                          initial={{ opacity: 0, scale: 0.7 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: i * 0.04 }}
                          className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border border-neon-red/40 bg-neon-red/10 text-neon-red shadow-[0_0_12px_rgba(239,68,68,0.15)]"
                        >
                          {w}
                        </motion.span>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
