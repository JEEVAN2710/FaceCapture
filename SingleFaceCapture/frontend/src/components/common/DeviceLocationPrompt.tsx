import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Navigation, X, AlertTriangle, Smartphone, Monitor, HelpCircle } from 'lucide-react';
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
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'mobile' | 'desktop'>(() => {
    return typeof window !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
      ? 'mobile'
      : 'desktop';
  });

  const isDenied = permissionState === 'denied';

  const handleRequest = async () => {
    if (isDenied) {
      // If browser already marked it denied, open the visual step-by-step unblock modal
      setShowHelpModal(true);
      return;
    }

    const coords = await requestCoordinates();
    if (coords && onLocationGranted) {
      onLocationGranted();
    } else if (!coords) {
      // If request failed (e.g. user blocked or device disabled), show the unblock guide modal
      setShowHelpModal(true);
    }
  };


  // Automatically close help modal when location becomes active/granted in-place
  React.useEffect(() => {
    if (isGpsActive || permissionState === 'granted') {
      setShowHelpModal(false);
    }
  }, [isGpsActive, permissionState]);

  const handleVerifyInPlace = async () => {
    const coords = await requestCoordinates();
    if (coords) {
      setShowHelpModal(false);
      if (onLocationGranted) onLocationGranted();
    }
  };

  if (isGpsActive || isDismissed) {
    return null;
  }

  return (
    <>
      {/* Inline Banner Style */}
      {inline ? (
        <div className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
          isDenied 
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' 
            : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
        }`}>
          <div className="flex items-center gap-2.5">
            {isDenied ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <MapPin className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
            )}
            <span>
              {isDenied
                ? 'Location is blocked in browser settings. Please enable it.'
                : 'Location is not enabled. Please enable device location.'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={handleRequest}
              isLoading={isLoading}
              leftIcon={isDenied ? <HelpCircle className="w-3 h-3" /> : <Navigation className="w-3 h-3" />}
              className={`text-xs py-1 px-3 font-semibold ${
                isDenied 
                  ? 'bg-rose-600 hover:bg-rose-500 text-white' 
                  : 'bg-amber-500 hover:bg-amber-400 text-black'
              }`}
            >
              {isDenied ? 'How to Enable' : 'Enable Location'}
            </Button>
          </div>
        </div>
      ) : (
        /* Floating Bottom Toast Prompt */
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="fixed bottom-4 left-4 right-4 max-w-md mx-auto z-50 pointer-events-auto shadow-2xl"
          >
            <div className={`p-4 rounded-3xl backdrop-blur-xl flex flex-col gap-3 shadow-2xl ${
              isDenied
                ? 'bg-zinc-950/95 border border-rose-500/40 shadow-glow-rose'
                : 'bg-zinc-950/95 border border-amber-500/40 shadow-glow-amber'
            }`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
                    isDenied
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                      : 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                  }`}>
                    {isDenied ? (
                      <AlertTriangle className="w-5 h-5" />
                    ) : (
                      <MapPin className="w-5 h-5 animate-bounce" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white tracking-tight">
                      {isDenied ? 'Location Permission Blocked 🔒' : 'Location is not enabled'}
                    </h4>
                    <p className="text-[11px] text-zinc-400 leading-tight mt-0.5">
                      {isDenied
                        ? 'Location is blocked in browser settings. Please enable it to capture verified device location.'
                        : 'Please enable device location to proceed with verified biometric KYC.'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsDismissed(true)}
                  className="text-zinc-500 hover:text-zinc-300 p-1"
                  title="Dismiss prompt"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {isDenied ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowHelpModal(true)}
                    leftIcon={<HelpCircle className="w-3.5 h-3.5" />}
                    className="w-full justify-center text-xs py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-lg"
                  >
                    📖 How to Enable Location (2 Steps)
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleRequest}
                    isLoading={isLoading}
                    leftIcon={<Navigation className="w-3.5 h-3.5" />}
                    className="w-full justify-center text-xs py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-glow-green"
                  >
                    📍 Tap to Enable Location
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Step-by-Step Unblock Guide Modal */}
      <AnimatePresence>
        {showHelpModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-zinc-900 border border-zinc-700/60 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-white"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">How to Enable Location</h3>
                    <p className="text-xs text-zinc-400">Follow these 2 quick steps in your browser</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowHelpModal(false)}
                  className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Device Tabs */}
              <div className="grid grid-cols-2 p-1 bg-zinc-950 rounded-2xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('mobile')}
                  className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-xl transition-all ${
                    activeTab === 'mobile'
                      ? 'bg-zinc-800 text-white shadow-sm border border-zinc-700'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('desktop')}
                  className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-xl transition-all ${
                    activeTab === 'desktop'
                      ? 'bg-zinc-800 text-white shadow-sm border border-zinc-700'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop / Laptop</span>
                </button>
              </div>

              {/* Instructions Content */}
              <div className="flex flex-col gap-3 text-xs">
                {activeTab === 'mobile' ? (
                  <>
                    <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center shrink-0">
                        1
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-zinc-200">Tap the Lock 🔒 or Settings 🎛️ Icon</span>
                        <span className="text-zinc-400 text-[11px]">
                          Look at the top URL search bar on Chrome / Safari and tap the lock or "aA" icon.
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center shrink-0">
                        2
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-zinc-200">Set "Location" to "Allow"</span>
                        <span className="text-zinc-400 text-[11px]">
                          Tap <strong>Permissions</strong> (or Website Settings) &rarr; change <strong>Location</strong> to <strong>Allow</strong>.
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0">
                        3
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-zinc-200">Return to this Tab</span>
                        <span className="text-zinc-400 text-[11px]">
                          Your device GPS will automatically activate in-place without losing your current progress!
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center shrink-0">
                        1
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-zinc-200">Click the Tune/Padlock 🔒 Icon</span>
                        <span className="text-zinc-400 text-[11px]">
                          Located on the left side of the address bar next to <code>https://...</code>.
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center shrink-0">
                        2
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-zinc-200">Toggle "Location" to "ON"</span>
                        <span className="text-zinc-400 text-[11px]">
                          Switch the toggle to <strong>Allow</strong> or click <strong>Reset permissions</strong>.
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0">
                        3
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-zinc-200">Click "Lock Location Now" Below</span>
                        <span className="text-zinc-400 text-[11px]">
                          Location will instantly lock in-place without page refresh.
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 pt-1">
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleVerifyInPlace}
                  isLoading={isLoading}
                  leftIcon={<Navigation className="w-4 h-4" />}
                  className="w-full justify-center py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-glow-green"
                >
                  📍 Verify & Lock Location Now
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setShowHelpModal(false);
                    setIsDismissed(true);
                  }}
                  className="text-xs text-zinc-400 hover:text-zinc-200 py-1 text-center transition-colors"
                >
                  Skip & continue with Network IP Location
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};


