import { useState } from 'react';
import { UserRegistrationStep } from './components/flow/UserRegistrationStep';
import { PanUploadStep } from './components/flow/PanUploadStep';
import { SingleFaceCapturePage } from './pages/SingleFaceCapturePage';
import { GalleryPage } from './pages/GalleryPage';

export type FlowStep = 'USER_REGISTRATION' | 'PAN_UPLOAD' | 'FACE_CAPTURE' | 'GALLERY';

export function App() {
  const [currentStep, setCurrentStep] = useState<FlowStep>('USER_REGISTRATION');

  const [user, setUser] = useState<{ userId: number; fullName: string; email: string } | null>(null);
  const [pan, setPan] = useState<{
    panDocumentId: number;
    panNumber: string;
    panName: string;
    panImageBase64: string;
  } | null>(null);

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
    setCurrentStep('USER_REGISTRATION');
  };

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
