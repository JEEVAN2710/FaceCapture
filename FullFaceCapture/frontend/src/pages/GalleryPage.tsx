import React, { useState, useEffect } from 'react';
import { captureService } from '../services/captureService';
import { ServerProcessedResponse } from '../types/capture';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { ProcessedResultCard } from '../components/preview/ProcessedResultCard';
import { Modal } from '../components/common/Modal';
import { ArrowLeft, RefreshCw, Trash2, Images, Sparkles, Loader2, User, ArrowRight } from 'lucide-react';

interface GalleryPageProps {
  onBackToCamera: () => void;
}

export const GalleryPage: React.FC<GalleryPageProps> = ({ onBackToCamera }) => {
  const [items, setItems] = useState<ServerProcessedResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<ServerProcessedResponse | null>(null);

  const fetchHistory = async () => {
    setIsLoading(true);
    try {
      const res = await captureService.getHistory(60);
      setItems(res.items);
    } catch (err) {
      console.error('Failed to load capture history:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await captureService.deleteCapture(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (selectedItem?.id === id) {
        setSelectedItem(null);
      }
    } catch (err) {
      console.error('Failed to delete capture:', err);
    }
  };

  const getImageUrl = (path: string) => {
    if (path.startsWith('http')) return path;
    const base = import.meta.env.VITE_API_URL || '';
    return `${base}${path}`;
  };

  const getAngleBadge = (angle?: string) => {
    if (angle === 'right') {
      return (
        <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
          <ArrowRight className="w-2.5 h-2.5" />
          Right Profile
        </span>
      );
    }
    if (angle === 'left') {
      return (
        <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
          <ArrowLeft className="w-2.5 h-2.5" />
          Left Profile
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
        <User className="w-2.5 h-2.5" />
        Straight
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-black text-white p-4 sm:p-8 flex flex-col items-center">
      <div className="w-full max-w-4xl flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Button
            variant="glass"
            size="sm"
            onClick={onBackToCamera}
            leftIcon={<ArrowLeft className="w-4 h-4" />}
          >
            Camera
          </Button>

          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Capture Gallery</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-zinc-800 border border-white/10 text-zinc-400 font-mono">
              {items.length} photos
            </span>
          </div>

          <Button
            variant="glass"
            size="icon"
            onClick={fetchHistory}
            title="Refresh gallery"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-8 h-8 text-apple-accent animate-spin" />
            <span className="text-sm text-zinc-400">Loading processed captures...</span>
          </div>
        ) : items.length === 0 ? (
          <Card className="flex flex-col items-center justify-center py-16 text-center gap-4">
            <div className="p-4 rounded-full bg-zinc-800/80 border border-white/10 text-zinc-500">
              <Images className="w-8 h-8" />
            </div>
            <div className="max-w-sm">
              <h3 className="text-base font-semibold text-white mb-1">No Captures Stored Yet</h3>
              <p className="text-xs text-zinc-400 mb-4">
                Use the 3-step guided camera to capture Straight, Right, and Left face angles.
              </p>
              <Button variant="primary" size="md" onClick={onBackToCamera}>
                Open Camera
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className="group relative rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 cursor-pointer transition-all duration-200 hover:border-apple-accent/50 hover:scale-[1.02] aspect-[3/4]"
              >
                <img
                  src={getImageUrl(item.portraitCroppedUrl || item.thumbnailUrl)}
                  alt="Face thumbnail"
                  className="w-full h-full object-cover"
                />

                {/* Gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-85 group-hover:opacity-100 transition-opacity" />

                {/* Top Badges */}
                <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
                  {getAngleBadge(item.angle)}
                  <div className="px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-bold font-mono text-apple-accent border border-apple-accent/30 flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>{item.stats.sharpnessIndex}%</span>
                  </div>
                </div>

                {/* Delete Button */}
                <button
                  onClick={(e) => handleDelete(item.id, e)}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 text-zinc-400 hover:text-apple-red hover:bg-black/90 opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Delete capture"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                {/* Bottom Metadata */}
                <div className="absolute bottom-2.5 inset-x-2.5 text-left">
                  <span className="text-[11px] font-semibold text-white block truncate">
                    {new Date(item.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })} —{' '}
                    {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[10px] text-zinc-400 font-mono">
                    {item.stats.width} × {item.stats.height} • {(item.stats.sizeBytes / 1024).toFixed(0)}KB
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <Modal
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        title="Capture Details"
        maxWidth="lg"
      >
        {selectedItem && <ProcessedResultCard result={selectedItem} />}
      </Modal>
    </div>
  );
};
