"use client";

import { useRouter } from 'next/navigation';
import { Play, Route, Sparkles } from 'lucide-react';
import { usePipelineStore } from '@/stores/pipeline';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/label';
import { GlassPanel } from '@/components/layout/GlassPanel';

export default function PipelineIndexPage() {
  const router = useRouter();
  const initPipeline = usePipelineStore((s) => s.initPipeline);
  const runId = usePipelineStore((s) => s.runId);

  const handleStart = () => {
    initPipeline();
    const nextRunId = usePipelineStore.getState().runId;
    const target = nextRunId || `run-${Math.random().toString(36).slice(2, 9)}`;
    setTimeout(() => router.push(`/dashboard/pipeline/${target}`), 50);
  };

  return (
    <div className="space-y-6 p-6 lg:p-8">
      <GlassPanel
        title="Pipeline Overview"
        description="Monitor the fairness-audit workflow across detection, translation, sentiment, and verification stages."
        icon={<Route className="w-5 h-5 text-neon-cyan" />}
        right={<Badge variant="info">Operational</Badge>}
      >
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Available Runs</p>
              <p className="mt-3 text-3xl font-display font-bold">{runId ? 1 : 0}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Latest Status</p>
              <p className="mt-3 text-lg font-semibold">Ready for execution</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Core Modules</p>
              <p className="mt-3 text-lg font-semibold">12 stages</p>
            </div>
          </div>

          <div className="rounded-2xl border border-neon-cyan/20 bg-neon-cyan/5 p-4 text-sm text-foreground/90">
            <div className="flex items-center gap-2 text-neon-cyan">
              <Sparkles className="w-4 h-4" />
              <span className="font-medium">Overview</span>
            </div>
            <p className="mt-2 leading-6 text-muted-foreground">
              The pipeline handles input ingestion, language detection, speech transcription, translation,
              sentiment and emotion scoring, fairness inspection, fact verification, graph reasoning, and
              final reporting.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={handleStart} className="neon-btn">
              <Play className="w-4 h-4" />
              Start New Run
            </Button>
            {runId && (
              <Button variant="secondary" asChild>
                <a href={`/dashboard/pipeline/${runId}`}>View active run</a>
              </Button>
            )}
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}
