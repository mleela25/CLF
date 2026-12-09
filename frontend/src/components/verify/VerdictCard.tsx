'use client';

import { motion } from 'framer-motion';
import { CheckCircle, XCircle, HelpCircle } from 'lucide-react';
import { cn, formatPercent } from '@/lib/utils';

interface VerdictCardProps {
  verdict: 'true' | 'partially_true' | 'neutral' | 'partially_false' | 'false';
  confidence: number;
  explanation?: string;
}

const verdictConfig = {
  true: {
    label: 'TRUE',
    Icon: CheckCircle,
    badgeClass: 'bg-neon-green/15 text-neon-green border-neon-green/30',
    glowClass: 'shadow-glow-green',
    textClass: 'text-neon-green',
    ringColor: '#22C55E',
  },
  partially_true: {
    label: 'PARTIALLY TRUE',
    Icon: HelpCircle,
    badgeClass: 'bg-neon-amber/15 text-neon-amber border-neon-amber/30',
    glowClass: 'shadow-glow-amber',
    textClass: 'text-neon-amber',
    ringColor: '#F59E0B',
  },
  neutral: {
    label: 'NEUTRAL',
    Icon: HelpCircle,
    badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    glowClass: 'shadow-glow-cyan',
    textClass: 'text-sky-400',
    ringColor: '#38BDF8',
  },
  partially_false: {
    label: 'PARTIALLY FALSE',
    Icon: HelpCircle,
    badgeClass: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    glowClass: 'shadow-glow-orange',
    textClass: 'text-orange-400',
    ringColor: '#FB923C',
  },
  false: {
    label: 'FALSE',
    Icon: XCircle,
    badgeClass: 'bg-neon-red/15 text-neon-red border-neon-red/30',
    glowClass: 'shadow-glow-red',
    textClass: 'text-neon-red',
    ringColor: '#EF4444',
  },
};

export function VerdictCard({ verdict, confidence, explanation }: VerdictCardProps) {
  const config = verdictConfig[verdict] ?? verdictConfig.neutral;
  const { Icon } = config;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - confidence * circumference;
  const confidencePercent = Math.round(confidence * 100);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={cn(
        'glass p-6 md:p-8 space-y-6 rounded-3xl border relative overflow-hidden',
        config.glowClass,
      )}
    >
      {/* 1. Confidence Score clearly positioned ABOVE the verdict */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="relative w-16 h-16 shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
              <motion.circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke={config.ringColor}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ delay: 0.2, duration: 1.0, ease: 'easeOut' }}
                style={{ filter: `drop-shadow(0 0 6px ${config.ringColor})` }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={cn('text-sm font-display font-black', config.textClass)}>
                {confidencePercent}%
              </span>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-widest font-semibold text-muted-foreground">Confidence Score</span>
              <span className={cn('text-xs px-2 py-0.5 rounded-full font-bold border', config.badgeClass)}>
                {confidencePercent >= 75 ? 'High Confidence' : confidencePercent >= 50 ? 'Moderate Confidence' : 'Low Confidence'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Derived from multi-source cross-referencing and verification algorithms
            </p>
          </div>
        </div>

        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className={cn(
            'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold tracking-wider border',
            config.badgeClass,
          )}
        >
          <Icon className="w-4 h-4" />
          FACT CHECK VERDICT
        </motion.div>
      </div>

      {/* 2. Fact Check Verdict Headline */}
      <div className="space-y-3">
        <motion.div
          initial={{ opacity: 0, x: -15 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="flex items-center gap-3 flex-wrap"
        >
          <h1 className={cn('text-4xl md:text-5xl font-display font-black tracking-tight', config.textClass)}>
            {verdict === 'true' ? 'VERIFIED TRUE' : verdict === 'false' ? 'VERIFIED FALSE' : config.label}
          </h1>
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="text-muted-foreground text-base md:text-lg leading-relaxed max-w-3xl"
        >
          {explanation ?? 'Cross-referenced against verified encyclopedic, government, and multi-source independent evidence.'}
        </motion.p>
      </div>
    </motion.div>
  );
}
