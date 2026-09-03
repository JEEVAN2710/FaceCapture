import { useState, useEffect, useCallback } from 'react';
import { audioFeedback } from '../services/audioFeedbackService';

export const useAudioCue = (initialEnabled = true) => {
  const [isAudioEnabled, setIsAudioEnabled] = useState(initialEnabled);

  useEffect(() => {
    audioFeedback.setEnabled(isAudioEnabled);
  }, [isAudioEnabled]);

  const toggleAudio = useCallback(() => {
    setIsAudioEnabled((prev) => {
      const next = !prev;
      audioFeedback.setEnabled(next);
      if (next) {
        audioFeedback.playTick();
      }
      return next;
    });
  }, []);

  return {
    isAudioEnabled,
    toggleAudio,
    playTick: () => audioFeedback.playTick(),
    playLockOn: () => audioFeedback.playLockOn(),
    playShutter: () => audioFeedback.playShutter(),
    playSuccess: () => audioFeedback.playSuccessChime(),
    playError: () => audioFeedback.playErrorBeep(),
  };
};
