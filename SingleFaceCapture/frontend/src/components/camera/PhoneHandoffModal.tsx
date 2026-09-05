import React, { useEffect, useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';
import { handoffClient, HandoffSessionData } from '../../services/handoffClient';
import {
  Smartphone,
  X,
  Copy,
  Check,
  Loader2,
  Wifi,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../common/Button';

interface PhoneHandoffModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: { userId: number; fullName: string; email: string };
  pan: { panDocumentId: number; panNumber: string; panName: string; panImageBase64?: string };
  onHandoffComplete: (result: any) => void;
}

export const PhoneHandoffModal: React.FC<PhoneHandoffModalProps> = ({
  isOpen,
  onClose,
  user,
  pan,
  onHandoffComplete,
}) => {
  const [session, setSession] = useState<HandoffSessionData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [liveStatus, setLiveStatus] = useState<'WAITING' | 'CONNECTED' | 'CAPTURING' | 'COMPLETED' | 'EXPIRED'>('WAITING');
  
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize handoff session when modal opens
  useEffect(() => {
    if (!isOpen) {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setSession(null);
      setError(null);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setError(null);
    setLiveStatus('WAITING');

    const clientOrigin = window.location.origin;

    handoffClient
      .createHandoff({
        user: {
          userId: user.userId,
          fullName: user.fullName,
          email: user.email,
        },
        pan: {
          panDocumentId: pan.panDocumentId,
          panNumber: pan.panNumber,
          panName: pan.panName,
        },
        clientOrigin,
      })
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.data) {
          setSession(res.data);
          setLiveStatus(res.data.status);
          startPolling(res.data.sessionToken);
        } else {
          setError('Could not generate mobile handoff session.');
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Handoff creation error:', err);
        setError(err.message || 'Failed to initialize mobile session.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [isOpen, pan.panDocumentId, pan.panName, pan.panNumber, user.email, user.fullName, user.userId]);

  // Polling loop to check mobile connection & completion
  const startPolling = (token: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollIntervalRef.current = setInterval(async () => {
      try {
        const res = await handoffClient.getHandoffStatus(token);
        if (res.success && res.data) {
          setLiveStatus(res.data.status);

          if (res.data.status === 'COMPLETED' && res.data.result) {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            setTimeout(() => {
              onHandoffComplete(res.data.result);
              onClose();
            }, 900);
          }
        }
      } catch (pollErr) {
        console.warn('Handoff status poll notice:', pollErr);
      }
    }, 1500);
  };

  const handleCopyLink = () => {
    if (!session?.directUrl) return;
    navigator.clipboard.writeText(session.directUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          transition={{ duration: 0.25 }}
          className="relative w-full max-w-md rounded-3xl bg-zinc-950 border border-white/15 p-6 shadow-2xl text-white flex flex-col gap-4 my-auto selection:bg-emerald-500/30"
        >
          {/* Top Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-apple-accent/15 border border-apple-accent/30 flex items-center justify-center text-apple-accent shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span>Capture with Smartphone</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-medium">
                  Instant Sync
                </span>
              </h3>
              <p className="text-xs text-zinc-400">
                Scan the QR code to seamlessly continue on your phone.
              </p>
            </div>
          </div>

          {/* Main QR Display / Loader Area */}
          <div className="relative rounded-2xl bg-zinc-900/90 border border-white/10 p-5 flex flex-col items-center justify-center min-h-[260px]">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                <Loader2 className="w-8 h-8 text-apple-accent animate-spin" />
                <span className="text-xs text-zinc-400 font-medium">Generating secure QR code...</span>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center gap-2 py-6 text-center text-red-400 text-xs">
                <span>{error}</span>
                <Button variant="glass" size="sm" onClick={() => onClose()} className="mt-2 text-xs">
                  Close
                </Button>
              </div>
            ) : session?.qrUrl ? (
              <div className="flex flex-col items-center gap-3">
                {/* Clean High-Contrast QR Code Card */}
                <div className="p-3.5 rounded-2xl bg-white shadow-xl flex items-center justify-center">
                  <QRCodeSVG
                    value={session.qrUrl}
                    size={190}
                    level="M"
                    includeMargin={false}
                    className="rounded-lg"
                  />
                </div>

                {/* Live Device Status Indicator */}
                <div
                  className={`w-full py-1.5 px-3 rounded-full text-xs font-medium flex items-center justify-center gap-2 border transition-all ${
                    liveStatus === 'COMPLETED'
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : liveStatus === 'CONNECTED'
                      ? 'bg-blue-500/20 border-blue-500/40 text-blue-300 shadow-glow-blue'
                      : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                  }`}
                >
                  {liveStatus === 'COMPLETED' && (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>✓ Photo Captured! Syncing to PC...</span>
                    </>
                  )}
                  {liveStatus === 'CONNECTED' && (
                    <>
                      <Smartphone className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                      <span>📱 Smartphone Connected! Taking photo on mobile...</span>
                    </>
                  )}
                  {liveStatus === 'WAITING' && (
                    <>
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                      <span>Point your phone camera at this QR code</span>
                    </>
                  )}
                  {liveStatus === 'EXPIRED' && (
                    <span>⚠️ Session expired. Please regenerate.</span>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* Quick Steps Guide */}
          <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="p-2 rounded-xl bg-zinc-900/60 border border-white/5 flex flex-col items-center">
              <span className="font-bold text-apple-accent mb-0.5">1. Open Camera</span>
              <span className="text-[10px] text-zinc-400 leading-tight">Use normal iPhone or Android camera</span>
            </div>
            <div className="p-2 rounded-xl bg-zinc-900/60 border border-white/5 flex flex-col items-center">
              <span className="font-bold text-blue-400 mb-0.5">2. Scan & Tap</span>
              <span className="text-[10px] text-zinc-400 leading-tight">Tap the browser notification link</span>
            </div>
            <div className="p-2 rounded-xl bg-zinc-900/60 border border-white/5 flex flex-col items-center">
              <span className="font-bold text-emerald-400 mb-0.5">3. Auto Sync</span>
              <span className="text-[10px] text-zinc-400 leading-tight">Both devices update together</span>
            </div>
          </div>

          {/* Fallback Direct URL & Copy Button */}
          {session?.directUrl && (
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/5 flex items-center justify-between gap-2 text-xs">
              <div className="flex flex-col truncate">
                <span className="text-[10px] text-zinc-400 flex items-center gap-1">
                  <Wifi className="w-3 h-3 text-emerald-400" /> Direct Mobile URL
                </span>
                <span className="font-mono text-[10px] text-zinc-300 truncate">
                  {session.directUrl}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-white/10 text-xs flex items-center gap-1 shrink-0 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}

          {/* Footer Action */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-zinc-500">
              User #{user.userId} • {pan.panNumber}
            </span>
            <Button
              variant="glass"
              size="sm"
              onClick={onClose}
              className="text-xs"
            >
              Use PC Camera Instead
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
