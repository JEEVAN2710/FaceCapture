import React, { useEffect, useState } from 'react';
import { MultiAngleSession } from '../../types/capture';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { QualityScorecard } from './QualityScorecard';
import { CheckCircle2, Download, RefreshCw, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

interface MultiAngleSummaryModalProps {
  isOpen: boolean;
  session: MultiAngleSession;
  onResetSession: () => void;
  onRetakeAngle: (step: 'FRONT' | 'RIGHT' | 'LEFT') => void;
}

export const MultiAngleSummaryModal: React.FC<MultiAngleSummaryModalProps> = ({
  isOpen,
  session,
  onResetSession,
  onRetakeAngle,
}) => {
  const [selectedAngle, setSelectedAngle] = useState<'all' | 'front' | 'right' | 'left'>('all');

  useEffect(() => {
    if (isOpen && session.isComplete) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#30d158', '#0a84ff', '#ffd60a'],
      });
    }
  }, [isOpen, session.isComplete]);

  const angles = [
    { id: 'front', step: 'FRONT' as const, label: '1. Straight Face', frame: session.front },
    { id: 'right', step: 'RIGHT' as const, label: '2. Right Profile', frame: session.right },
    { id: 'left', step: 'LEFT' as const, label: '3. Left Profile', frame: session.left },
  ];

  const getImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    const base = import.meta.env.VITE_API_URL || '';
    return `${base}${path}`;
  };

  const avgScore = Math.round(
    ((session.front?.qualitySnapshot.overallQualityScore || 0) +
      (session.right?.qualitySnapshot.overallQualityScore || 0) +
      (session.left?.qualitySnapshot.overallQualityScore || 0)) /
      3
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onResetSession}
      title="Multi-Angle Face Enrollment Complete"
      maxWidth="4xl"
    >
      <div className="flex flex-col gap-6">
        {/* Header Banner */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-apple-accent/20 text-apple-accent border border-apple-accent/40 shadow-glow-green">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-white">All 3 Face Angles Captured & Saved</h4>
              <p className="text-xs text-emerald-300/80">
                Front, Right Profile, and Left Profile photos stored on server
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[11px] text-zinc-400 block uppercase font-medium">Session Score</span>
              <span className="text-xl font-bold font-mono text-apple-accent">{avgScore}%</span>
            </div>
          </div>
        </div>

        {/* 3-Angle Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {angles.map((angle) => {
            const frame = angle.frame;
            if (!frame) return null;

            const serverPhotoUrl = frame.serverResponse?.portraitCroppedUrl
              ? getImageUrl(frame.serverResponse.portraitCroppedUrl)
              : frame.dataUrl;

            return (
              <div
                key={angle.id}
                className="flex flex-col rounded-2xl bg-zinc-900 border border-white/10 overflow-hidden shadow-lg"
              >
                {/* Card Title */}
                <div className="flex items-center justify-between p-3 border-b border-white/10 bg-zinc-900/90">
                  <span className="text-xs font-bold text-white">{angle.label}</span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-apple-accent/15 text-apple-accent border border-apple-accent/30">
                    {frame.qualitySnapshot.overallQualityScore}%
                  </span>
                </div>

                {/* Photo Display */}
                <div className="relative aspect-[3/4] bg-black overflow-hidden flex items-center justify-center">
                  <img
                    src={serverPhotoUrl}
                    alt={angle.label}
                    className="w-full h-full object-cover"
                  />

                  {/* Pose Badge */}
                  <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-mono text-zinc-300 border border-white/10">
                    Y: {Math.round(frame.poseSnapshot.yaw)}°
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="p-3 bg-zinc-900/60 border-t border-white/5 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onRetakeAngle(angle.step)}
                    className="text-xs text-zinc-400 hover:text-white transition-colors"
                  >
                    Retake
                  </button>

                  <a
                    href={serverPhotoUrl}
                    download={`face_${angle.id}_${session.sessionId}.jpg`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="ghost" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />}>
                      Download
                    </Button>
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quality Detail View if single angle selected */}
        {selectedAngle !== 'all' && (
          <div className="p-4 rounded-2xl bg-zinc-900/60 border border-white/5">
            <h4 className="text-sm font-semibold text-white mb-3">
              Biometric Breakdown for {selectedAngle.toUpperCase()}
            </h4>
            {session[selectedAngle] && (
              <QualityScorecard quality={session[selectedAngle]!.qualitySnapshot} />
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
          <Button
            variant="glass"
            size="md"
            onClick={() => setSelectedAngle(selectedAngle === 'all' ? 'front' : 'all')}
            leftIcon={<Sparkles className="w-4 h-4 text-apple-accent" />}
          >
            {selectedAngle === 'all' ? 'View Biometric Breakdown' : 'Hide Breakdown'}
          </Button>

          <Button
            variant="primary"
            size="lg"
            onClick={onResetSession}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Capture New Session
          </Button>
        </div>
      </div>
    </Modal>
  );
};
