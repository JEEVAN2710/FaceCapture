import React, { useState, useEffect } from 'react';
import { livenessEngine } from '../../liveness-engine';
import { ShieldCheck, Activity, Eye, Zap, AlertTriangle } from 'lucide-react';

export const LivenessDebugOverlay: React.FC = () => {
  const isDebugEnv = import.meta.env.VITE_LIVENESS_DEBUG === 'true';
  const [isOpen, setIsOpen] = useState(false);
  const [telemetry, setTelemetry] = useState(livenessEngine.getDebugTelemetry());

  useEffect(() => {
    if (!isDebugEnv && !isOpen) return;

    const interval = setInterval(() => {
      setTelemetry(livenessEngine.getDebugTelemetry());
    }, 100);

    return () => clearInterval(interval);
  }, [isDebugEnv, isOpen]);

  // Only render if VITE_LIVENESS_DEBUG=true or developer toggled
  if (!isDebugEnv && !isOpen) return null;

  const {
    sessionId,
    state,
    currentStep,
    blinkResult,
    motionResult,
    temporalResult,
    screenResult,
    finalResult,
  } = telemetry;

  return (
    <div className="fixed top-20 right-4 z-50 pointer-events-auto select-none">
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="px-2.5 py-1.5 rounded-xl bg-zinc-900/90 border border-emerald-500/40 text-[11px] font-mono text-emerald-400 shadow-2xl backdrop-blur-md hover:bg-zinc-800 flex items-center gap-1.5"
        >
          <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
          <span>Liveness Debug HUD</span>
        </button>
      ) : (
        <div className="w-80 p-3.5 rounded-2xl bg-zinc-950/95 border border-emerald-500/30 shadow-2xl backdrop-blur-xl text-xs font-mono text-zinc-300 flex flex-col gap-2.5">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>LIVENESS TELEMETRY</span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-zinc-500 hover:text-white text-xs px-1.5 py-0.5 rounded-md hover:bg-white/10"
            >
              ✕
            </button>
          </div>

          {/* Session & State */}
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="p-1.5 rounded-lg bg-zinc-900/80 border border-white/5">
              <span className="text-zinc-500 block text-[9px]">ENGINE STATE</span>
              <span className="font-bold text-white truncate">{state}</span>
            </div>
            <div className="p-1.5 rounded-lg bg-zinc-900/80 border border-white/5">
              <span className="text-zinc-500 block text-[9px]">SESSION</span>
              <span className="font-bold text-zinc-400 truncate">{sessionId.slice(0, 14)}...</span>
            </div>
          </div>

          {/* Active Challenge */}
          <div className="p-2 rounded-xl bg-zinc-900/80 border border-amber-500/20 flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-amber-400 font-bold flex items-center gap-1">
                <Zap className="w-3 h-3" />
                <span>{currentStep ? currentStep.type : 'NONE'}</span>
              </span>
              <span className="text-amber-300 font-bold">{currentStep?.progress || 0}%</span>
            </div>
            {/* Progress Bar */}
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${currentStep?.progress || 0}%` }}
              />
            </div>
          </div>

          {/* Kinematics (Pose & Velocity) */}
          <div className="p-2 rounded-xl bg-zinc-900/80 border border-white/5 flex flex-col gap-1 text-[10px]">
            <div className="flex items-center justify-between text-zinc-400">
              <span>YAW: <strong className="text-white">{motionResult?.currentPose?.yaw || 0}°</strong></span>
              <span>PITCH: <strong className="text-white">{motionResult?.currentPose?.pitch || 0}°</strong></span>
              <span>ROLL: <strong className="text-white">{motionResult?.currentPose?.roll || 0}°</strong></span>
            </div>
            <div className="flex items-center justify-between text-zinc-400 mt-0.5">
              <span>VELOCITY: <strong className="text-white">{motionResult?.currentVelocity || 0}°/s</strong></span>
              <span>SMOOTH: <strong className="text-emerald-400">{motionResult?.smoothnessScore || 0}%</strong></span>
            </div>
          </div>

          {/* Blink & Eye EAR */}
          <div className="p-2 rounded-xl bg-zinc-900/80 border border-white/5 flex items-center justify-between text-[11px]">
            <span className="text-purple-400 font-bold flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              <span>EAR: {blinkResult?.avgEar || 0}</span>
            </span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
              blinkResult?.phase === 'CLOSED'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-zinc-800 text-zinc-400'
            }`}>
              {blinkResult?.phase || 'OPEN'}
            </span>
          </div>

          {/* Security Analyzers (Temporal & Screen Artifact) */}
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="p-2 rounded-xl bg-zinc-900/80 border border-white/5 flex flex-col">
              <span className="text-zinc-500">TEMPORAL</span>
              <span className={`text-xs font-bold ${temporalResult?.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                {temporalResult?.score || 0}%
              </span>
              <span className="text-[9px] text-zinc-500">{temporalResult?.isFrozen ? 'FROZEN' : 'ACTIVE'}</span>
            </div>
            <div className="p-2 rounded-xl bg-zinc-900/80 border border-white/5 flex flex-col">
              <span className="text-zinc-500">SCREEN ARTIFACT</span>
              <span className={`text-xs font-bold ${!screenResult?.suspicious ? 'text-emerald-400' : 'text-red-400'}`}>
                {screenResult?.score || 0}%
              </span>
              <span className="text-[9px] text-zinc-500">{screenResult?.moireDetected ? 'MOIRE DETECTED' : 'CLEAN'}</span>
            </div>
          </div>

          {/* Final Decision */}
          {finalResult && (
            <div className={`p-2 rounded-xl border flex items-center justify-between text-[11px] font-bold ${
              finalResult.passed
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                : 'bg-red-500/10 border-red-500/40 text-apple-red'
            }`}>
              <span>DECISION: {finalResult.passed ? 'PASSED ✓' : 'FAILED ✕'}</span>
              <span>SCORE: {finalResult.score}%</span>
            </div>
          )}

          {/* Signals / Warnings */}
          {temporalResult?.signals && temporalResult.signals.length > 0 && (
            <div className="text-[9px] text-amber-400 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span className="truncate">{temporalResult.signals.join(', ')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
