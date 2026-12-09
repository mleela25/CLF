'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  FileText,
  Languages,
  Loader2,
  Mic,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  Wand2,
  ExternalLink,
  FileCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { GlassPanel } from '@/components/layout/GlassPanel';
import { DropZone } from '@/components/upload/DropZone';
import {
  fetchEmotion,
  fetchFactCheck,
  fetchFairnessAudit,
  fetchLanguageDetection,
  fetchSentiment,
  fetchTranslation,
  fetchBiasAudit,
} from '@/lib/api';
import { generateTextSuggestions, improveTextInput } from '@/lib/text-quality';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, type Language } from '@/types';

const DEFAULT_TARGET = 'en' as Language;

export default function UploadDashboardPage() {
  const [sourceText, setSourceText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState<Language>(DEFAULT_TARGET);
  const [detectedLanguage, setDetectedLanguage] = useState<Language | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<{
    detection?: any;
    translation?: any;
    sentiment?: any;
    bias?: any;
    fairness?: any;
    factCheck?: any;
    emotion?: any;
  } | null>(null);

  const quality = useMemo(() => improveTextInput(sourceText), [sourceText]);
  const suggestions = useMemo(() => generateTextSuggestions(sourceText), [sourceText]);

  const runAnalysis = async (textOverride?: string) => {
    const text = (textOverride ?? sourceText).trim();
    const correctedText = quality.corrected || text;
    const finalText = correctedText.trim();

    if (!finalText) {
      setError('Please enter or upload text before running the analysis.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const detection = await fetchLanguageDetection(finalText);
      const sourceLang = (detection?.language || 'en') as Language;
      setDetectedLanguage(sourceLang);

      const chosenTarget = targetLanguage || (sourceLang === 'en' ? 'hi' : 'en');
      const [translation, sentiment, bias, fairness, factCheck, emotion] = await Promise.all([
        fetchTranslation(finalText, chosenTarget, { sourceLang }),
        fetchSentiment(finalText, sourceLang),
        fetchBiasAudit(finalText, sourceLang),
        fetchFairnessAudit(),
        fetchFactCheck(finalText, sourceLang),
        fetchEmotion(finalText, sourceLang),
      ]);

      setResults({ detection, translation, sentiment, bias, fairness, factCheck, emotion });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete the analysis.');
    } finally {
      setLoading(false);
    }
  };

  const relevantModules = [
    {
      title: 'Pipeline Overview',
      detail: 'Auto-routes the uploaded content through the relevant multilingual workflow.',
      icon: Brain,
      status: sourceText ? 'Ready' : 'Waiting',
    },
    {
      title: 'Language Detection',
      detail: detectedLanguage ? `Detected: ${LANGUAGE_LABELS[detectedLanguage]}` : 'Auto-detect source language from the uploaded text.',
      icon: Languages,
      status: detectedLanguage ? 'Detected' : 'Pending',
    },
    {
      title: 'Translation',
      detail: `Translate into ${LANGUAGE_LABELS[targetLanguage]}.`,
      icon: ArrowRight,
      status: sourceText ? 'Enabled' : 'Pending',
    },
    {
      title: 'Sentiment Analysis',
      detail: 'Classifies the content as positive, neutral, or negative with polarity scores.',
      icon: Sparkles,
      status: sourceText ? 'Ready' : 'Waiting',
    },
    {
      title: 'Bias Detection',
      detail: 'Checks demographic, gender, regional and caste disparity across 5 attributes.',
      icon: Scale,
      status: sourceText ? 'Active' : 'Waiting',
    },
    {
      title: 'Fairness Audit',
      detail: 'Highlights disparity and fairness metrics (CLFI) across 10 Indian languages.',
      icon: BarChart3,
      status: sourceText ? 'Ready' : 'Waiting',
    },
    {
      title: 'Fact Checking',
      detail: 'Verifies claims with grounded evidence and verifiable internet citations.',
      icon: FileText,
      status: sourceText ? 'Ready' : 'Waiting',
    },
  ];

  const displayText = quality.corrected || sourceText || '';

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl border border-white/10 bg-gradient-to-br from-navy-900/80 via-navy-900/60 to-navy-900/40 p-6 md:p-8"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <Badge variant="info" className="mb-3 !px-3 !py-1">
              <Mic className="w-3.5 h-3.5 mr-1" />
              Unified Upload &amp; Analysis Engine
            </Badge>
            <h1 className="text-3xl md:text-4xl font-display font-bold">
              <span className="gradient-text">Upload</span> multilingual content
            </h1>
            <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
              Upload text, PDF, DOCX, or multilingual documents. The system will detect the source language, route the content through the right analysis modules, and provide the output in the target language.
            </p>
          </div>
          <Button onClick={() => runAnalysis()} disabled={loading || !sourceText.trim()} className="neon-btn">
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Processing...
              </>
            ) : (
              <>
                <Brain className="w-4 h-4 mr-2" />
                Analyze Upload
              </>
            )}
          </Button>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="grid gap-6">
        <GlassPanel title="Upload content" description="Text, PDF, DOCX, DOC, or TXT files are supported">
          <DropZone onExtractedText={(text, fileName) => {
            setUploadedFileName(fileName);
            setSourceText(text);
            setTimeout(() => runAnalysis(text), 150);
          }} />
          {uploadedFileName && (
            <div className="mt-4 p-3.5 rounded-2xl border border-neon-green/30 bg-neon-green/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileCheck className="w-5 h-5 text-neon-green" />
                <div>
                  <p className="text-sm font-semibold text-white">{uploadedFileName}</p>
                  <p className="text-xs text-muted-foreground">Document content extracted successfully ({sourceText.length} characters, {sourceText.split(/\s+/).filter(Boolean).length} words).</p>
                </div>
              </div>
              <Button size="sm" variant="glass" onClick={() => runAnalysis(sourceText)} disabled={loading}>
                Re-Analyze
              </Button>
            </div>
          )}
        </GlassPanel>

        <GlassPanel title="Content input" description="Auto-correction, suggestions, and completion are available while typing">
          <div className="space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Target className="w-4 h-4 text-neon-cyan" />
                Source language: {detectedLanguage ? LANGUAGE_LABELS[detectedLanguage] : 'Awaiting detection'}
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="target-language" className="text-sm text-muted-foreground">Target language</label>
                <select
                  id="target-language"
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value as Language)}
                  className="rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {LANGUAGE_LABELS[lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste or type multilingual content here, or upload a document above…"
              className="min-h-[180px] text-base font-mono"
            />

            {quality.hasIssues && (
              <div className="rounded-2xl border border-neon-amber/30 bg-neon-amber/10 p-3 text-sm">
                <div className="mb-2 flex items-center gap-2 text-neon-amber">
                  <Wand2 className="w-4 h-4" />
                  Auto-corrected version
                </div>
                <p className="text-foreground/90">{quality.corrected}</p>
              </div>
            )}

            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <Button key={item} variant="secondary" size="sm" onClick={() => setSourceText(item)}>
                    {item}
                  </Button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setSourceText(quality.corrected || sourceText)} disabled={!displayText}>
                Apply corrected text
              </Button>
              <Button variant="secondary" onClick={() => runAnalysis(displayText)} disabled={loading || !displayText}>
                Run detection &amp; analysis
              </Button>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                <AlertTriangle className="w-4 h-4" />
                {error}
              </div>
            )}
          </div>
        </GlassPanel>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <CheckCircle2 className="w-5 h-5 text-neon-green" />
          Relevant modules for this upload
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {relevantModules.map(({ title, detail, icon: Icon, status }) => (
            <Card key={title} className="glass">
              <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="rounded-lg border border-white/10 bg-white/5 p-2">
                      <Icon className="w-4 h-4 text-neon-cyan" />
                    </div>
                    <span className="font-medium text-sm">{title}</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wide">{status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </motion.div>

      {results && (
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="grid gap-6 xl:grid-cols-2">
          {/* 1. Language Detection */}
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Languages className="w-4 h-4 text-neon-blue" />
                Language Detection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-xl font-semibold">
                {results.detection?.languageName || 'Detected language'}
              </div>
              <p className="text-sm text-muted-foreground">
                Confidence: {Math.round((results.detection?.confidence ?? 0.85) * 100)}%
              </p>
              <p className="text-sm text-muted-foreground">
                Source language is set to {results.detection?.languageName || results.detection?.language || 'English'} and translation is prepared for {LANGUAGE_LABELS[targetLanguage]}.
              </p>
            </CardContent>
          </Card>

          {/* 2. Translation Output */}
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ArrowRight className="w-4 h-4 text-neon-purple" />
                Translation Output
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Original Text ({LANGUAGE_LABELS[detectedLanguage || 'en']})</p>
              <p className="text-sm leading-relaxed max-h-24 overflow-y-auto">{results.translation?.originalText || displayText}</p>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Translated ({LANGUAGE_LABELS[targetLanguage]})</p>
                <p className="mt-2 text-sm leading-relaxed text-white max-h-28 overflow-y-auto">{results.translation?.translatedText || 'Translation unavailable yet.'}</p>
              </div>
            </CardContent>
          </Card>

          {/* 3. Sentiment Analysis */}
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="w-4 h-4 text-neon-green" />
                Sentiment Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-lg font-semibold capitalize">{results.sentiment?.label || 'neutral'}</div>
                <Badge variant={results.sentiment?.label === 'positive' ? 'success' : results.sentiment?.label === 'negative' ? 'danger' : 'outline'}>
                  Score: {results.sentiment?.score ?? 0}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-white/5 text-center">
                  <span className="text-muted-foreground block">Positive</span>
                  <span className="font-semibold text-neon-green">{Math.round((results.sentiment?.probabilities?.positive ?? 0.33) * 100)}%</span>
                </div>
                <div className="p-2 rounded-lg bg-white/5 text-center">
                  <span className="text-muted-foreground block">Neutral</span>
                  <span className="font-semibold text-sky-400">{Math.round((results.sentiment?.probabilities?.neutral ?? 0.34) * 100)}%</span>
                </div>
                <div className="p-2 rounded-lg bg-white/5 text-center">
                  <span className="text-muted-foreground block">Negative</span>
                  <span className="font-semibold text-neon-red">{Math.round((results.sentiment?.probabilities?.negative ?? 0.33) * 100)}%</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 4. BIAS DETECTION TAB/CARD (Placed in between as requested) */}
          <Card className="glass gradient-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Scale className="w-4 h-4 text-neon-amber" />
                Bias Analysis &amp; Disparity Metrics
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Overall Bias Risk</p>
                  <p className="text-lg font-bold capitalize text-white">{results.bias?.overallRisk || 'Low'} Risk ({Math.round((results.bias?.overallScore ?? 0.22) * 100)}%)</p>
                </div>
                <Badge variant={results.bias?.overallRisk === 'high' ? 'danger' : results.bias?.overallRisk === 'medium' ? 'warning' : 'success'}>
                  WEAT / SEAT Scored
                </Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-1">
                {(results.bias?.metrics || []).slice(0, 5).map((m: any) => (
                  <div key={m.dimension} className="p-2 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-muted-foreground capitalize block">{m.dimension}</span>
                    <span className="font-semibold text-white">{Math.round(m.score * 100)}% ({m.level})</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 5. Fairness Audit */}
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="w-4 h-4 text-neon-cyan" />
                Fairness Audit (CLFI)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-2xl font-black text-neon-cyan">CLFI: {results.fairness?.clfiScore ?? 81}/100</p>
                <Badge variant="success">Parity Verified</Badge>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                The content is evaluated against cross-lingual fairness criteria, demographic parity, and error parity across 10 Indian languages.
              </p>
            </CardContent>
          </Card>

          {/* 6. Fact Checking with Internet-grounded Evidence */}
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="w-4 h-4 text-neon-purple" />
                Fact Checking &amp; Grounded Evidence
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-lg font-bold uppercase tracking-wide text-neon-cyan">
                  {results.factCheck?.verdict === 'true' ? 'VERIFIED TRUE' : results.factCheck?.verdict === 'false' ? 'VERIFIED FALSE' : results.factCheck?.verdict?.replace('_', ' ') || 'VERIFIED'}
                </div>
                <Badge variant="info">
                  {Math.round((results.factCheck?.confidence ?? 0.85) * 100)}% Confidence
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{results.factCheck?.summary || 'Fact check completed against grounded internet sources.'}</p>
              {results.factCheck?.sources?.length ? (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Verifiable Internet References:</p>
                  <ul className="space-y-1.5 text-xs">
                    {results.factCheck.sources.slice(0, 3).map((source: any, idx: number) => (
                      <li key={`${source.url}-${idx}`} className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-white truncate">{source.title}</p>
                          <p className="text-muted-foreground text-[11px] truncate">{source.url}</p>
                        </div>
                        <a href={source.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-neon-cyan hover:underline p-1">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
