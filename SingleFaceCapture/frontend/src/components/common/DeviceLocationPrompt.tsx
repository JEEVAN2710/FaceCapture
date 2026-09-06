import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Navigation, X } from 'lucide-react';
import { Button } from './Button';
import { useLiveGeolocation } from '../../hooks/useLiveGeolocation';

interface DeviceLocationPromptProps {
  onLocationGranted?: () => void;
  inline?: boolean;
}

export const DeviceLocationPrompt: React.FC<DeviceLocationPromptProps> = ({
  onLocationGranted,
  inline = false,
}) => {
  const { isGpsActive, permissionState, requestCoordinates, isLoading } = useLiveGeolocation();
  const [isDismissed, setIsDismissed] = useState(false);

  const handleRequest = async () => {
    const coords = await requestCoordinates();
    if (coords && onLocationGranted) {
      onLocationGranted();
    }
  };

  if (isGpsActive || isDismissed) {
    return null;
  }

  const isDenied = permissionState === 'denied';

  if (inline) {
    return (
      <div className="w-full p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-amber-300">
          <MapPin className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
          <span>
            {isDenied
              ? 'Location blocked. Enable location in browser settings.'
              : 'Device location needed for verified KYC.'}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={handleRequest}
          isLoading={isLoading}
          leftIcon={<Navigation className="w-3 h-3" />}
          className="text-xs py-1 px-3 bg-amber-500 hover:bg-amber-400 text-black font-semibold shrink-0"
        >
          {isDenied ? 'Retry' : 'Allow GPS'}
        </Button>
      </div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 15 }}
        className="fixed bottom-4 left-4 right-4 max-w-md mx-auto z-50 pointer-events-auto shadow-2xl"
      >
        <div className="p-4 rounded-3xl bg-zinc-950/95 border border-amber-500/40 backdrop-blur-xl flex flex-col gap-3 shadow-glow-amber">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 animate-bounce" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white tracking-tight">
                  {isDenied ? 'Location Permission Blocked' : 'Enable Device GPS Location'}
                </h4>
                <p className="text-[11px] text-zinc-400 leading-tight mt-0.5">
                  {isDenied
                    ? 'Tap the lock icon in URL bar to allow Location, then tap Retry.'
                    : 'Tap below to open the browser permission prompt and verify device location.'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsDismissed(true)}
              className="text-zinc-500 hover:text-zinc-300 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleRequest}
              isLoading={isLoading}
              leftIcon={<Navigation className="w-3.5 h-3.5" />}
              className="w-full justify-center text-xs py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-glow-green"
            >
              {isDenied ? 'Retry Location Permission' : '📍 Tap to Allow Browser Location'}
            </Button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
