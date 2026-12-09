"use client";

import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Clock3, LoaderCircle, Sparkles, Workflow } from 'lucide-react';
import { Badge } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { GlassPanel } from '@/components/layout/GlassPanel';
import { Progress } from '@/components/ui/progress';
import { usePipelineStore } from '@/stores/pipeline';
import { PIPELINE_STAGES } from '@/types';

interface Props {
  params: { runId: string };
}

const stageTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'danger'> = {
  pending: 'default',
  active: 'info',
  completed: 'success',
  skipped: 'warning',
  error: 'danger',
};

export default function PipelineRunPage({ params }: Props) {
  const { runId } = params;
  const stages = usePipelineStore((s) => s.stages);
  const overallProgress = usePipelineStore((s) => s.overallProgress);
  const running = usePipelineStore((s) => s.running);
  const currentFile = usePipelineStore((s) => s.currentFile);
  const simulateRun = usePipelineStore((s) => s.simulateRun);
  const initPipeline = usePipelineStore((s) => s.initPipeline);

  const completedCount = stages.filter((stage) => stage.status === 'completed').length;
  const activeStage = stages.find((stage) => stage.status === 'active');

  const handleStart = async () => {
    if (!usePipelineStore.getState().runId) {
      initPipeline(currentFile ?? undefined);
    }
    await simulateRun();
  };

  return (
    <div className="space-y-6 p-6 lg:p-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Pipeline run</p>
          <h1 className="mt-2 text-3xl font-display font-bold">{runId}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" asChild>
            <Link href="/dashboard/pipeline">
              <ArrowLeft className="w-4 h-4" />
              Overview
            </Link>
          </Button>
          <Button className="neon-btn" onClick={handleStart} disabled={running}>
            {running ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Workflow className="w-4 h-4" />}
            {running ? 'Running' : 'Run Pipeline'}
          </Button>
        </div>
      </div>

      <GlassPanel
        title="Execution Overview"
        description="Current status and processing metrics for this analytical run."
        icon={<Sparkles className="w-5 h-5 text-neon-cyan" />}
        right={<Badge variant={running ? 'info' : completedCount === PIPELINE_STAGES.length ? 'success' : 'outline'}>{running ? 'In Progress' : completedCount === PIPELINE_STAGES.length ? 'Completed' : 'Queued'}</Badge>}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Overall progress</span>
            <span>{overallProgress}%</span>
          </div>
          <Progress value={overallProgress} />

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Current stage</p>
              <p className="mt-3 text-lg font-semibold">{activeStage?.label ?? 'Awaiting start'}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Completed</p>
              <p className="mt-3 text-lg font-semibold">{completedCount}/{PIPELINE_STAGES.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Current input</p>
              <p className="mt-3 text-lg font-semibold truncate">{currentFile?.name ?? 'No upload selected'}</p>
            </div>
          </div>
        </div>
      </GlassPanel>

      <GlassPanel title="Pipeline Stages" description="Execution chain for the fairness and translation system.">
        <div className="space-y-3">
          {stages.map((stage) => {
            const isDone = stage.status === 'completed';
            const isActive = stage.status === 'active';
            const isPending = stage.status === 'pending';

            return (
              <div
                key={stage.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-neon-green" />
                    ) : isActive ? (
                      <LoaderCircle className="w-4 h-4 animate-spin text-neon-cyan" />
                    ) : (
                      <Clock3 className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{stage.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {isDone ? 'Completed successfully' : isActive ? 'Running now' : isPending ? 'Waiting to start' : 'Skipped'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-28">
                    <Progress value={stage.progress} className="h-1.5" />
                  </div>
                  <Badge variant={stageTone[stage.status] ?? 'default'}>{stage.status}</Badge>
                </div>
              </div>
            );
          })}
        </div>
      </GlassPanel>
    </div>
  );
}
