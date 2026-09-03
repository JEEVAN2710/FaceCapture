import React, { useEffect, useState } from 'react';
import { CapturedFrame } from '../../types/capture';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { QualityScorecard } from './QualityScorecard';
import { ProcessedResultCard } from './ProcessedResultCard';
import { RefreshCw, Upload, Sparkles, AlertCircle } from 'lucide-react';
import confetti from 'canvas-confetti';

interface CaptureReviewModalProps {
  isOpen: boolean;
  capturedFrame: CapturedFrame | null;
  onRetake: () => void;
  onUpload: () => Promise<void>;
  isUploading: boolean;
  uploadError: string | null;
}

export const CaptureReviewModal: React.FC<CaptureReviewModalProps> = ({
  isOpen,
  capturedFrame,
  onRetake,
  onUpload,
  isUploading,
  uploadError,
}) => {
  const [activeTab, setActiveTab] = useState<'photo' | 'scorecard'>('photo');

  // Trigger confetti when server upload succeeds
  useEffect(() => {
    if (capturedFrame?.serverResponse) {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#30d158', '#0a84ff', '#ffd60a'],
      });
    }
  }, [capturedFrame?.serverResponse]);

  if (!capturedFrame) return null;

  const hasServerResult = !!capturedFrame.serverResponse;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onRetake}
      title={hasServerResult ? 'Capture Complete' : 'Inspect Face Capture'}
      maxWidth="lg"
    >
      <div className="flex flex-col gap-5">
        {/* Error Alert */}
        {uploadError && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-apple-red text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Tab Selection */}
        {!hasServerResult && (
          <div className="flex p-1 rounded-xl bg-zinc-900 border border-white/5 gap-1">
            <button
              onClick={() => setActiveTab('photo')}
              className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors ${
                activeTab === 'photo'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Captured Photo
            </button>
            <button
              onClick={() => setActiveTab('scorecard')}
              className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'scorecard'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-apple-accent" />
              Biometric Scorecard ({capturedFrame.qualitySnapshot.overallQualityScore}%)
            </button>
          </div>
        )}

        {/* Content Body */}
        {hasServerResult ? (
          <ProcessedResultCard result={capturedFrame.serverResponse!} />
        ) : activeTab === 'photo' ? (
          <div className="relative rounded-2xl overflow-hidden bg-black border border-white/10 flex items-center justify-center max-h-96">
            <img
              src={capturedFrame.dataUrl}
              alt="Captured Face"
              className="w-full h-full object-contain max-h-96 rounded-2xl"
            />
            {/* Resolution Tag */}
            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-mono text-zinc-300 border border-white/10">
              {capturedFrame.width} × {capturedFrame.height}
            </div>
          </div>
        ) : (
          <QualityScorecard quality={capturedFrame.qualitySnapshot} />
        )}

        {/* Action Controls */}
        <div className="flex items-center gap-3 pt-2">
          <Button
            variant="glass"
            size="md"
            onClick={onRetake}
            leftIcon={<RefreshCw className="w-4 h-4" />}
            className="flex-1"
            disabled={isUploading}
          >
            {hasServerResult ? 'Capture Another' : 'Retake'}
          </Button>

          {!hasServerResult && (
            <Button
              variant="primary"
              size="md"
              onClick={onUpload}
              isLoading={isUploading}
              leftIcon={<Upload className="w-4 h-4" />}
              className="flex-1"
            >
              Save & Process
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};
