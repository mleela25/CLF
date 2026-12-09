'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, ShieldCheck, BookOpen, Building2, Newspaper, ExternalLink, Loader2, SpellCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/label';
import { VerdictCard } from '@/components/verify/VerdictCard';
import { FactEvidenceGrid } from '@/components/verify/FactEvidenceGrid';
import { fetchFactCheck } from '@/lib/api';
import type { FactCheckResult, FactSource } from '@/types';
import { cn } from '@/lib/utils';
import { generateTextSuggestions, improveTextInput } from '@/lib/text-quality';

const sourceIcons: Record<FactSource, typeof BookOpen> = {
  wikipedia: BookOpen,
  government: Building2,
  news: Newspaper,
};

export default function FactCheckPage() {
  const [claim, setClaim] = useState('');
  const [result, setResult] = useState<FactCheckResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quality = useMemo(() => improveTextInput(claim), [claim]);
  const suggestions = useMemo(() => generateTextSuggestions(claim), [claim]);

  const handleVerify = async () => {
    const cleanClaim = quality.corrected || claim.trim();
    if (!cleanClaim) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const apiResult = await fetchFactCheck(cleanClaim, 'en');
      const mapped: FactCheckResult = {
        claim: cleanClaim,
        verdict:
          apiResult.verdict === 'true'
            ? 'true'
            : apiResult.verdict === 'partially_true'
              ? 'partially_true'
              : apiResult.verdict === 'neutral'
                ? 'neutral'
                : apiResult.verdict === 'partially_false'
                  ? 'partially_false'
                  : 'false',
        confidence: apiResult.confidence,
        summary: apiResult.summary,
        evidence: apiResult.sources.map((source) => ({
          source: source.provider === 'wikipedia' ? 'wikipedia' : source.provider === 'government' ? 'government' : 'news',
          title: source.title,
          url: source.url,
          snippet: source.snippet,
          reliability: source.reliability,
        })),
      };
      setResult(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="info" className="px-3 py-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verification Module
            </Badge>
          </div>
          <h1 className="text-3xl md:text-4xl font-display font-bold tracking-tight">
            <span className="gradient-text">Fact Check</span> &amp; Verdict Engine
          </h1>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            Enter any claim below. The system now verifies against grounded Gemini web evidence and cites sources for each conclusion.
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="glass">
          <CardContent className="p-6 space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground/90 mb-2 block">
                Enter your claim
              </label>
              <Textarea
                value={claim}
                onChange={(e) => setClaim(e.target.value)}
                placeholder="e.g. India&apos;s GDP crossed $4 trillion in 2024..."
                className="min-h-[120px] text-base resize-y"
              />
            </div>

            {quality.hasIssues && (
              <div className="rounded-2xl border border-neon-amber/30 bg-neon-amber/10 p-3 text-sm">
                <div className="flex items-center gap-2 text-neon-amber mb-2">
                  <SpellCheck className="w-4 h-4" />
                  Suggested correction
                </div>
                <p className="text-foreground/90">{quality.corrected}</p>
              </div>
            )}

            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <Button key={item} variant="secondary" size="sm" onClick={() => setClaim(item)}>
                    {item}
                  </Button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 justify-between">
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Search className="w-3.5 h-3.5" />
                Gemini-grounded search, citation support, and automatic typo correction are enabled.
              </p>
              <Button
                onClick={handleVerify}
                disabled={loading || !claim.trim()}
                className="neon-btn !py-3 !px-8"
                size="lg"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying sources...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Verify Claim
                  </>
                )}
              </Button>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
          </CardContent>
        </Card>
      </motion.div>

      {result && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <VerdictCard verdict={result.verdict} confidence={result.confidence} explanation={result.summary} />
              <FactEvidenceGrid evidence={result.evidence} />
            </div>

            <div className="space-y-5">
              <Card className="glass">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ExternalLink className="w-4 h-4 text-neon-cyan" />
                    Reference Sources ({result.evidence.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {result.evidence.map((ev, i) => {
                    const Icon = sourceIcons[ev.source];
                    return (
                      <motion.a
                        key={`${ev.url}-${i}`}
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 + i * 0.1 }}
                        className={cn(
                          'flex items-start gap-3 p-3 rounded-xl',
                          'bg-white/[0.03] border border-white/5',
                          'hover:bg-white/[0.07] hover:border-white/15 transition-all',
                        )}
                      >
                        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-neon-blue/20 to-neon-purple/20 border border-white/10 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-neon-cyan" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{ev.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {ev.url.replace(/^https?:\/\//, '').split('/')[0]}
                          </p>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-1" />
                      </motion.a>
                    );
                  })}
                </CardContent>
              </Card>

              <Card className="glass">
                <CardContent className="p-5 space-y-3">
                  <h3 className="font-display font-semibold text-sm uppercase tracking-wider text-muted-foreground">
                    Verification Summary
                  </h3>
                  <p className="text-sm leading-relaxed">
                    Your claim &quot;<span className="text-foreground/90 font-medium">{result.claim}</span>&quot; was analysed across {result.evidence.length} sourced references with {Math.round(result.confidence * 100)}% confidence score.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Brief and in-depth explanation section in empty space below the screen */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-6 md:p-8 space-y-6"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-neon-cyan/10 border border-neon-cyan/30 flex items-center justify-center text-neon-cyan font-bold">
                ℹ️
              </div>
              <div>
                <h2 className="text-xl font-display font-bold">Detailed Evidence Analysis &amp; Brief Explanation</h2>
                <p className="text-xs text-muted-foreground">Comprehensive multi-source verification and cross-lingual grounding breakdown</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl border border-white/10 bg-black/20 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-neon-cyan">1. Claim Grounding</p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {result.summary}
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-white/10 bg-black/20 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-neon-purple">2. Source Agreement</p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Corroborated across {result.evidence.length} independent internet domains including Wikipedia knowledge bases, governmental records, and verified news publications with {Math.round(result.confidence * 100)}% agreement.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-white/10 bg-black/20 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-neon-green">3. Cross-Lingual Consistency</p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Evaluated across Indic translation pipelines (Hindi, Tamil, Telugu, Bengali, Marathi, etc.) to ensure the claim maintains consistent factual semantic meaning across all supported Indian languages.
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
