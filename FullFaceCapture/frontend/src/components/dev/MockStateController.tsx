import React, { useState } from 'react';
import { GuideState, ErrorCode } from '../../types/ui';
import { POSE_STEPS } from '../../hooks/useMockCaptureSession';
import {
  Sliders,
  Play,
  Square,
  Camera,
  RotateCcw,
  ChevronUp,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import { Button } from '../common/Button';

interface MockStateControllerProps {
  guideState: GuideState;
  onSetGuideState: (state: GuideState) => void;
  currentPoseIndex: number;
  onSelectPose: (index: number) => void;
  activeError: ErrorCode | null;
  onTriggerError: (code: ErrorCode) => void;
  onClearError: () => void;
  isSimulating: boolean;
  onStartSimulation: () => void;
  onStopSimulation: () => void;
  onCapturePose: () => void;
  onResetAll: () => void;
}

export const MockStateController: React.FC<MockStateControllerProps> = ({
  guideState,
  onSetGuideState,
  currentPoseIndex,
  onSelectPose,
  activeError,
  onTriggerError,
  onClearError,
  isSimulating,
  onStartSimulation,
  onStopSimulation,
  onCapturePose,
  onResetAll,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const guideStates: GuideState[] = [
    'IDLE',
    'SEARCHING',
    'FACE_DETECTED',
    'FACE_NOT_CENTERED',
    'LOW_LIGHT',
    'READY',
    'CAPTURING',
    'CAPTURED',
    'ERROR',
  ];

  const errorCodes: { code: ErrorCode; label: string }[] = [
    { code: 'NO_FACE', label: 'No Face' },
    { code: 'MULTIPLE_FACES', label: 'Multiple Faces' },
    { code: 'MOVE_CLOSER', label: 'Move Closer' },
    { code: 'MOVE_FARTHER', label: 'Move Farther' },
    { code: 'NOT_CENTERED', label: 'Not Centered' },
    { code: 'LOW_LIGHT', label: 'Low Light' },
    { code: 'TOO_BRIGHT', label: 'Too Bright' },
    { code: 'BLURRY', label: 'Blurry' },
    { code: 'HOLD_STILL', label: 'Hold Still' },
    { code: 'PERMISSION_REQUIRED', label: 'No Permission' },
  ];

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end pointer-events-auto">
      {/* Drawer Content */}
      {isOpen && (
        <div className="glass-panel w-80 sm:w-96 max-h-[75vh] overflow-y-auto rounded-3xl p-5 mb-3 shadow-2xl border border-white/20 text-white flex flex-col gap-4 text-xs">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2 font-bold text-sm tracking-wide">
              <Sliders className="w-4 h-4 text-apple-accent" />
              <span>UI Mock State Controller</span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-zinc-400 hover:text-white p-1"
            >
              ✕
            </button>
          </div>

          {/* 1. Automated Simulation Flow */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase text-zinc-400 tracking-wider">
              Automatic Simulation
            </span>
            {isSimulating ? (
              <Button
                variant="danger"
                size="sm"
                className="w-full"
                onClick={onStopSimulation}
                leftIcon={<Square className="w-3.5 h-3.5" />}
              >
                Stop Simulation
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                className="w-full font-bold"
                onClick={onStartSimulation}
                leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
              >
                Auto-Run 6-Pose Flow
              </Button>
            )}
          </div>

          {/* 2. Step Selector */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase text-zinc-400 tracking-wider">
              Pose Steps (6 Angles)
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {POSE_STEPS.map((pose, idx) => (
                <button
                  key={pose.step}
                  onClick={() => onSelectPose(idx)}
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-medium truncate transition-colors ${
                    currentPoseIndex === idx
                      ? 'bg-apple-accent text-black font-bold border-apple-accent'
                      : 'bg-zinc-800/80 text-zinc-300 border-white/10 hover:bg-zinc-700'
                  }`}
                >
                  {idx + 1}. {pose.step.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Guide Visual States */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase text-zinc-400 tracking-wider">
              Face Guide Visual States
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {guideStates.map((st) => (
                <button
                  key={st}
                  onClick={() => {
                    onClearError();
                    onSetGuideState(st);
                  }}
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-medium truncate transition-colors ${
                    guideState === st && !activeError
                      ? 'bg-blue-500 text-white font-bold border-blue-400'
                      : 'bg-zinc-800/80 text-zinc-300 border-white/10 hover:bg-zinc-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Mock Error States */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase text-zinc-400 tracking-wider">
                Error & Warning States
              </span>
              {activeError && (
                <button
                  onClick={onClearError}
                  className="text-[10px] text-apple-accent hover:underline"
                >
                  Clear Error
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {errorCodes.map((err) => (
                <button
                  key={err.code}
                  onClick={() => onTriggerError(err.code)}
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-medium text-left truncate transition-colors ${
                    activeError === err.code
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500'
                      : 'bg-zinc-800/80 text-zinc-300 border-white/10 hover:bg-zinc-700'
                  }`}
                >
                  ⚠ {err.label}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Direct Actions */}
          <div className="flex items-center gap-2 pt-2 border-t border-white/10">
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={onCapturePose}
              leftIcon={<Camera className="w-3.5 h-3.5" />}
            >
              Snap Pose
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetAll}
              title="Reset entire session"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Toggle Pill Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="glass-pill px-4 py-2.5 rounded-full flex items-center gap-2.5 text-xs font-semibold text-white hover:border-apple-accent/50 transition-all duration-200 shadow-2xl"
      >
        <Sparkles className="w-4 h-4 text-apple-accent" />
        <span>Mock Controller</span>
        {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-zinc-400" /> : <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />}
      </button>
    </div>
  );
};
