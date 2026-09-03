import React from 'react';
import { Volume2, VolumeX, SwitchCamera, Images, Sparkles } from 'lucide-react';
import { HoldSteadyRing } from '../progress/HoldSteadyRing';

interface CameraControlsProps {
  onCapture: () => void;
  onSwitchCamera?: () => void;
  onOpenGallery?: () => void;
  isReady: boolean;
  holdProgress: number; // 0 to 1
  autoCapture: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  disabled?: boolean;
}

export const CameraControls: React.FC<CameraControlsProps> = ({
  onCapture,
  onSwitchCamera,
  onOpenGallery,
  isReady,
  holdProgress,
  autoCapture,
  soundEnabled,
  onToggleSound,
  disabled = false,
}) => {
  return (
    <div className="flex items-center justify-between w-full max-w-sm px-6 py-4">
      {/* Sound Toggle */}
      <button
        onClick={onToggleSound}
        className="p-3 rounded-full glass-button text-zinc-300 hover:text-white"
        title={soundEnabled ? 'Mute audio cues' : 'Enable audio cues'}
      >
        {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-zinc-500" />}
      </button>

      {/* Primary Capture Button */}
      <div className="relative flex items-center justify-center">
        {/* Hold Progress Circular Ring */}
        <HoldSteadyRing progress={holdProgress} size={84} strokeWidth={4} />

        <button
          onClick={onCapture}
          disabled={disabled}
          className={`relative w-18 h-18 rounded-full flex items-center justify-center p-1.5 transition-all duration-200 focus:outline-none ${
            isReady
              ? 'scale-105'
              : 'hover:scale-102 active:scale-95'
          }`}
          style={{ width: 72, height: 72 }}
        >
          {/* Outer Ring */}
          <div
            className={`w-full h-full rounded-full border-2 p-1 flex items-center justify-center transition-colors duration-200 ${
              isReady
                ? 'border-apple-accent bg-apple-accent/20'
                : 'border-white/60 bg-transparent'
            }`}
          >
            {/* Inner Shutter Core */}
            <div
              className={`w-full h-full rounded-full transition-all duration-200 ${
                isReady
                  ? 'bg-apple-accent shadow-glow-green'
                  : 'bg-white hover:bg-zinc-200'
              }`}
            />
          </div>

          {autoCapture && (
            <div className="absolute -bottom-6 text-[10px] text-zinc-400 font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-apple-accent" />
              <span>Auto</span>
            </div>
          )}
        </button>
      </div>

      {/* Right Controls: Camera switch or Gallery */}
      <div className="flex items-center gap-2">
        {onSwitchCamera && (
          <button
            onClick={onSwitchCamera}
            className="p-3 rounded-full glass-button text-zinc-300 hover:text-white"
            title="Switch Camera"
          >
            <SwitchCamera className="w-5 h-5" />
          </button>
        )}

        {onOpenGallery && (
          <button
            onClick={onOpenGallery}
            className="p-3 rounded-full glass-button text-zinc-300 hover:text-white"
            title="View Gallery"
          >
            <Images className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};
