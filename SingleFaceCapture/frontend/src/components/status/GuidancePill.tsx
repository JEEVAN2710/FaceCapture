import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Sun,
  Camera,
  Maximize2,
  Minimize2,
  Eye,
  CheckCircle2,
} from 'lucide-react';
import { GuidanceMessage } from '../../types/face';

interface GuidancePillProps {
  guidance?: GuidanceMessage;
  isReady: boolean;
  holdProgress: number;
}

export const GuidancePill: React.FC<GuidancePillProps> = ({
  guidance,
  isReady,
  holdProgress,
}) => {
  const getIcon = () => {
    if (isReady || holdProgress > 0) {
      return <CheckCircle2 className="w-5 h-5 text-apple-accent animate-pulse" />;
    }

    if (!guidance) {
      return <Camera className="w-5 h-5 text-zinc-400" />;
    }

    switch (guidance.suggestedAction) {
      case 'move_closer':
        return <Maximize2 className="w-5 h-5 text-amber-400 animate-bounce" />;
      case 'move_further':
        return <Minimize2 className="w-5 h-5 text-amber-400 animate-bounce" />;
      case 'turn_left':
        return <ArrowLeft className="w-5 h-5 text-amber-400" />;
      case 'turn_right':
        return <ArrowRight className="w-5 h-5 text-amber-400" />;
      case 'tilt_up':
        return <ArrowUp className="w-5 h-5 text-amber-400" />;
      case 'tilt_down':
        return <ArrowDown className="w-5 h-5 text-amber-400" />;
      case 'more_light':
        return <Sun className="w-5 h-5 text-amber-400 animate-spin-slow" />;
      case 'open_eyes':
        return <Eye className="w-5 h-5 text-amber-400" />;
      case 'hold_still':
        return <Sparkles className="w-5 h-5 text-apple-accent animate-pulse" />;
      default:
        return <Camera className="w-5 h-5 text-zinc-400" />;
    }
  };

  const titleText = isReady
    ? holdProgress > 0
      ? `Hold still... ${Math.round(holdProgress * 100)}%`
      : 'Hold still for capture'
    : guidance?.title || 'Position your face';

  return (
    <div className="absolute top-6 inset-x-0 flex justify-center items-center pointer-events-none z-30 px-4">
      <AnimatePresence mode="wait">
        <motion.div
          key={guidance?.id || (isReady ? 'ready' : 'idle')}
          initial={{ opacity: 0, y: -10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className={`glass-pill px-5 py-3 rounded-full flex items-center gap-3 border shadow-2xl transition-all duration-300 ${
            isReady
              ? 'border-apple-accent/60 shadow-glow-green bg-black/80'
              : 'border-white/15 bg-zinc-900/80'
          }`}
        >
          <div className="shrink-0">{getIcon()}</div>
          <div className="flex flex-col text-left">
            <span
              className={`text-sm font-semibold tracking-tight leading-none ${
                isReady ? 'text-apple-accent' : 'text-white'
              }`}
            >
              {titleText}
            </span>
            {guidance?.subtitle && !isReady && (
              <span className="text-[11px] text-zinc-400 mt-0.5 leading-none font-medium">
                {guidance.subtitle}
              </span>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
