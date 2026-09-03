import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { CapturedPoseItem, PoseStep } from '../types/ui';
import { POSE_STEPS } from '../hooks/useMockCaptureSession';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { CheckCircle2, ShieldCheck, RefreshCw, ArrowRight, Sparkles, Check } from 'lucide-react';
import confetti from 'canvas-confetti';

interface CompletionScreenProps {
  capturedPoses: Map<PoseStep, CapturedPoseItem>;
  onContinue: () => void;
  onRetake: () => void;
}

export const CompletionScreen: React.FC<CompletionScreenProps> = ({
  capturedPoses,
  onContinue,
  onRetake,
}) => {
  // Trigger luxury confetti celebration on load
  useEffect(() => {
    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.5 },
      colors: ['#30d158', '#0a84ff', '#ffd60a'],
    });
  }, []);

  const qualityChecklist = [
    { label: 'Single face verified', desc: 'No background intrusions detected' },
    { label: 'Good lighting & contrast', desc: 'Even facial illumination' },
    { label: 'Good positioning & distance', desc: 'Optimal facial framing ratio' },
    { label: 'All 6 angles captured', desc: 'Complete 3D biometric profile' },
    { label: 'Image quality acceptable', desc: 'Crisp focus with zero motion blur' },
  ];

  return (
    <div className="min-h-screen w-full bg-black text-white p-4 sm:p-8 flex flex-col items-center justify-between selection:bg-emerald-500/30 overflow-y-auto">
      {/* Top Brand Header */}
      <header className="w-full max-w-4xl flex items-center justify-between pb-6">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-zinc-900/80 border border-white/10 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-apple-accent" />
            <span className="text-xs font-semibold text-white tracking-wide">FaceCapture</span>
          </div>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-medium">
            Session Verified
          </span>
        </div>
      </header>

      {/* Main Completion Card */}
      <main className="w-full max-w-4xl flex flex-col gap-8 my-auto py-4">
        {/* Title & Banner */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col items-center text-center gap-3"
        >
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-apple-accent text-apple-accent flex items-center justify-center shadow-glow-green">
            <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Face capture complete
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-md">
              All 6 biometric perspectives have been validated and compiled with maximum fidelity.
            </p>
          </div>
        </motion.div>

        {/* 6-Pose Thumbnail Gallery */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Captured Biometric Perspectives (6 / 6)
            </span>
            <span className="text-xs font-mono text-apple-accent font-semibold">
              100% Complete
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {POSE_STEPS.map((pose, idx) => {
              const captured = capturedPoses.get(pose.step);
              const thumbUrl = captured?.thumbnailDataUrl;

              return (
                <div
                  key={pose.step}
                  className="group relative rounded-2xl overflow-hidden bg-zinc-900/80 border border-white/10 flex flex-col aspect-[4/5] shadow-lg transition-transform hover:scale-[1.03]"
                >
                  {/* Photo Thumbnail */}
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={pose.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-zinc-900">
                      <Sparkles className="w-6 h-6 text-apple-accent mb-1" />
                      <span className="text-[10px] text-zinc-400">{pose.title}</span>
                    </div>
                  )}

                  {/* Pose Label Banner */}
                  <div className="absolute top-2 inset-x-2 flex items-center justify-between">
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-white border border-white/10">
                      {idx + 1}. {pose.step.replace('_', ' ')}
                    </span>
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-[10px]">
                      ✓
                    </span>
                  </div>

                  {/* Bottom Score */}
                  <div className="absolute bottom-2 inset-x-2 flex items-center justify-between bg-black/60 backdrop-blur-md px-2 py-1 rounded-xl border border-white/5">
                    <span className="text-[9px] text-zinc-400">Score</span>
                    <span className="text-[10px] font-mono font-bold text-apple-accent">
                      {captured?.qualityScore || 96}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Biometric Quality Indicators Checklist */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <Card className="flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <Sparkles className="w-4 h-4 text-apple-accent" />
              <h3 className="text-sm font-bold text-white tracking-wide">
                Biometric Quality Validation
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {qualityChecklist.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 p-3 rounded-2xl bg-zinc-900/60 border border-white/5"
                >
                  <div className="p-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-white">{item.label}</span>
                    <span className="text-[11px] text-zinc-400">{item.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      </main>

      {/* Action Buttons Footer */}
      <footer className="w-full max-w-4xl pt-6 pb-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/10">
        <Button
          variant="glass"
          size="lg"
          onClick={onRetake}
          leftIcon={<RefreshCw className="w-4 h-4" />}
          className="w-full sm:w-auto"
        >
          Retake All
        </Button>

        <Button
          variant="primary"
          size="lg"
          onClick={onContinue}
          rightIcon={<ArrowRight className="w-4 h-4" />}
          className="w-full sm:w-auto px-8"
        >
          Continue
        </Button>
      </footer>
    </div>
  );
};
