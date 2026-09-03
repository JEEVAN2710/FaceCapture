import React, { useState } from 'react';
import { ServerProcessedResponse } from '../../types/capture';
import { Download, CheckCircle, Sparkles } from 'lucide-react';
import { Button } from '../common/Button';

interface ProcessedResultCardProps {
  result: ServerProcessedResponse;
}

export const ProcessedResultCard: React.FC<ProcessedResultCardProps> = ({ result }) => {
  const [activeTab, setActiveTab] = useState<'portrait' | 'optimized' | 'raw'>('portrait');

  const getImageUrl = (path: string) => {
    if (path.startsWith('http')) return path;
    const base = import.meta.env.VITE_API_URL || '';
    return `${base}${path}`;
  };

  const currentUrl =
    activeTab === 'portrait'
      ? getImageUrl(result.portraitCroppedUrl)
      : activeTab === 'optimized'
      ? getImageUrl(result.optimizedWebpUrl)
      : getImageUrl(result.originalUrl);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header status */}
      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
        <div className="flex items-center gap-2.5">
          <CheckCircle className="w-5 h-5 text-apple-accent" />
          <span className="text-sm font-semibold text-emerald-300">
            Processed by Backend Sharp Pipeline
          </span>
        </div>
        <span className="text-xs font-mono text-zinc-400">ID: {result.id.slice(0, 8)}</span>
      </div>

      {/* Tabs */}
      <div className="flex p-1 rounded-xl bg-zinc-900 border border-white/5 gap-1">
        <button
          onClick={() => setActiveTab('portrait')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'portrait'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-apple-accent" />
          Portrait Crop
        </button>
        <button
          onClick={() => setActiveTab('optimized')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            activeTab === 'optimized'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          WebP
        </button>
        <button
          onClick={() => setActiveTab('raw')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            activeTab === 'raw'
              ? 'bg-zinc-800 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Original
        </button>
      </div>

      {/* Image Preview */}
      <div className="relative rounded-2xl overflow-hidden bg-black border border-white/10 flex items-center justify-center max-h-72">
        <img
          src={currentUrl}
          alt="Processed Face Capture"
          className="w-full h-full object-contain max-h-72"
        />
      </div>

      {/* Technical Metadata Breakdown */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-white/5">
          <span className="text-[10px] text-zinc-400 block uppercase">Resolution</span>
          <span className="text-xs font-semibold font-mono text-zinc-200">
            {result.stats.width} × {result.stats.height}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-white/5">
          <span className="text-[10px] text-zinc-400 block uppercase">Raw Size</span>
          <span className="text-xs font-semibold font-mono text-zinc-200">
            {formatBytes(result.stats.sizeBytes)}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-white/5">
          <span className="text-[10px] text-zinc-400 block uppercase">Sharp Index</span>
          <span className="text-xs font-semibold font-mono text-apple-accent">
            {result.stats.sharpnessIndex}/100
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <a
          href={currentUrl}
          download={`face_${result.id}_${activeTab}.webp`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1"
        >
          <Button variant="secondary" size="md" className="w-full" leftIcon={<Download className="w-4 h-4" />}>
            Download {activeTab === 'portrait' ? 'Portrait' : 'Image'}
          </Button>
        </a>
      </div>
    </div>
  );
};
