import { useState, useEffect } from 'react';
import { UserRegistrationStep } from './components/flow/UserRegistrationStep';
import { PanUploadStep } from './components/flow/PanUploadStep';
import { SingleFaceCapturePage } from './pages/SingleFaceCapturePage';
import { GalleryPage } from './pages/GalleryPage';
import { handoffClient } from './services/handoffClient';
import { Smartphone, Loader2, AlertCircle } from 'lucide-react';

export type FlowStep = 'USER_REGISTRATION' | 'PAN_UPLOAD' | 'FACE_CAPTURE' | 'GALLERY';

export function App() {
  const [currentStep, setCurrentStep] = useState<FlowStep>('USER_REGISTRATION');

  const [user, setUser] = useState<{ userId: number; fullName: string; email: string } | null>(null);
  const [pan, setPan] = useState<{
    panDocumentId: number;
    panNumber: string;
    panName: string;
    panImageBase64?: string;
  } | null>(null);

  const [handoffToken, setHandoffToken] = useState<string | null>(null);
  const [isHandoffLoading, setIsHandoffLoading] = useState<boolean>(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);

  // Check URL query parameters for mobile handoff token (?handoffToken=xxxx)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('handoffToken') || params.get('sessionToken');
    if (token) {
      setHandoffToken(token);
      setIsHandoffLoading(true);
      handoffClient
        .getHandoffSession(token)
        .then((res) => {
          if (res.success && res.data) {
            setUser(res.data.user);
            setPan(res.data.pan);
            setCurrentStep('FACE_CAPTURE');
          } else {
            setHandoffError('Could not load session from QR code. It may have expired.');
          }
        })
        .catch((err) => {
          console.error('Handoff session hydration error:', err);
          setHandoffError(err.message || 'Session expired or not found.');
        })
        .finally(() => {
          setIsHandoffLoading(false);
        });
    }
  }, []);

  const handleUserCreated = (createdUser: { userId: number; fullName: string; email: string }) => {
    setUser(createdUser);
    setCurrentStep('PAN_UPLOAD');
  };

  const handlePanUploaded = (uploadedPan: {
    panDocumentId: number;
    panNumber: string;
    panName: string;
    panImageBase64: string;
  }) => {
    setPan(uploadedPan);
    setCurrentStep('FACE_CAPTURE');
  };

  const handleStartNewSession = () => {
    setUser(null);
    setPan(null);
    setHandoffToken(null);
    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    setCurrentStep('USER_REGISTRATION');
  };

  if (isHandoffLoading) {
    return (
      <div className="w-full min-h-screen bg-black flex flex-col items-center justify-center text-center p-6 gap-4 selection:bg-emerald-500/30">
        <div className="w-14 h-14 rounded-2xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shadow-glow-blue">
          <Smartphone className="w-7 h-7 animate-pulse" />
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-bold text-white tracking-tight">Connecting Mobile Device...</h3>
          <p className="text-xs text-zinc-400">Loading your verified KYC session securely</p>
        </div>
        <Loader2 className="w-6 h-6 text-apple-accent animate-spin mt-2" />
      </div>
    );
  }

  if (handoffError) {
    return (
      <div className="w-full min-h-screen bg-black flex flex-col items-center justify-center text-center p-6 gap-4 selection:bg-emerald-500/30">
        <div className="w-14 h-14 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400">
          <AlertCircle className="w-7 h-7" />
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-bold text-white tracking-tight">Session Unavailable</h3>
          <p className="text-xs text-zinc-400 max-w-sm">{handoffError}</p>
        </div>
        <button
          onClick={() => {
            setHandoffError(null);
            setHandoffToken(null);
            window.history.replaceState({}, document.title, window.location.pathname);
            setCurrentStep('USER_REGISTRATION');
          }}
          className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold border border-white/10 transition-colors"
        >
          Start New Verification
        </button>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-black font-sans select-none overflow-x-hidden overflow-y-auto">
      {currentStep === 'USER_REGISTRATION' && (
        <UserRegistrationStep onSuccess={handleUserCreated} />
      )}

      {currentStep === 'PAN_UPLOAD' && user && (
        <PanUploadStep
          user={user}
          onSuccess={handlePanUploaded}
          onBack={() => setCurrentStep('USER_REGISTRATION')}
        />
      )}

      {currentStep === 'FACE_CAPTURE' && (
        <SingleFaceCapturePage
          user={user}
          pan={pan}
          handoffToken={handoffToken}
          onNewSession={handleStartNewSession}
          onOpenGallery={() => setCurrentStep('GALLERY')}
        />
      )}

      {currentStep === 'GALLERY' && (
        <GalleryPage onBackToCamera={() => setCurrentStep('FACE_CAPTURE')} />
      )}
    </div>
  );
}

export default App;
