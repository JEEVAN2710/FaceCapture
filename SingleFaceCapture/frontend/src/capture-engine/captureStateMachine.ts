import { CaptureState } from '../types/capture';

export type CaptureEvent =
  | { type: 'START_INIT' }
  | { type: 'CAMERA_READY' }
  | { type: 'AI_READY' }
  | { type: 'FACE_DETECTED' }
  | { type: 'FACE_LOST' }
  | { type: 'CRITERIA_MET' }
  | { type: 'CRITERIA_LOST' }
  | { type: 'TRIGGER_CAPTURE' }
  | { type: 'CAPTURE_COMPLETED' }
  | { type: 'RETAKE' }
  | { type: 'START_UPLOAD' }
  | { type: 'UPLOAD_SUCCESS' }
  | { type: 'UPLOAD_FAILED'; error: string }
  | { type: 'SET_ERROR'; error: string }
  | { type: 'RESET' };

export class CaptureStateMachine {
  private currentState: CaptureState = 'UNINITIALIZED';
  private errorMessage: string | null = null;
  private listeners: Array<(state: CaptureState, error: string | null) => void> = [];

  constructor(initialState: CaptureState = 'UNINITIALIZED') {
    this.currentState = initialState;
  }

  public getState(): CaptureState {
    return this.currentState;
  }

  public getErrorMessage(): string | null {
    return this.errorMessage;
  }

  public subscribe(listener: (state: CaptureState, error: string | null) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener(this.currentState, this.errorMessage));
  }

  public transition(event: CaptureEvent): CaptureState {
    const prevState = this.currentState;

    switch (this.currentState) {
      case 'UNINITIALIZED':
        if (event.type === 'START_INIT') {
          this.currentState = 'INITIALIZING_CAMERA';
        }
        break;

      case 'INITIALIZING_CAMERA':
        if (event.type === 'CAMERA_READY') {
          this.currentState = 'INITIALIZING_AI';
        } else if (event.type === 'SET_ERROR') {
          this.currentState = 'ERROR';
          this.errorMessage = event.error;
        }
        break;

      case 'INITIALIZING_AI':
        if (event.type === 'AI_READY') {
          this.currentState = 'READY_SEARCHING';
        } else if (event.type === 'SET_ERROR') {
          this.currentState = 'ERROR';
          this.errorMessage = event.error;
        }
        break;

      case 'READY_SEARCHING':
        if (event.type === 'FACE_DETECTED') {
          this.currentState = 'ALIGNING';
        } else if (event.type === 'TRIGGER_CAPTURE') {
          this.currentState = 'CAPTURING';
        }
        break;

      case 'ALIGNING':
        if (event.type === 'FACE_LOST') {
          this.currentState = 'READY_SEARCHING';
        } else if (event.type === 'CRITERIA_MET') {
          this.currentState = 'HOLDING_STEADY';
        } else if (event.type === 'TRIGGER_CAPTURE') {
          this.currentState = 'CAPTURING';
        }
        break;

      case 'HOLDING_STEADY':
        if (event.type === 'CRITERIA_LOST') {
          this.currentState = 'ALIGNING';
        } else if (event.type === 'FACE_LOST') {
          this.currentState = 'READY_SEARCHING';
        } else if (event.type === 'TRIGGER_CAPTURE') {
          this.currentState = 'CAPTURING';
        }
        break;

      case 'CAPTURING':
        if (event.type === 'CAPTURE_COMPLETED') {
          this.currentState = 'REVIEW';
        }
        break;

      case 'REVIEW':
        if (event.type === 'RETAKE') {
          this.currentState = 'READY_SEARCHING';
        } else if (event.type === 'START_UPLOAD') {
          this.currentState = 'UPLOADING';
        }
        break;

      case 'UPLOADING':
        if (event.type === 'UPLOAD_SUCCESS') {
          this.currentState = 'UPLOAD_SUCCESS';
        } else if (event.type === 'UPLOAD_FAILED') {
          this.currentState = 'REVIEW'; // Return to review on failure with error banner
          this.errorMessage = event.error;
        }
        break;

      case 'UPLOAD_SUCCESS':
        if (event.type === 'RETAKE' || event.type === 'RESET') {
          this.currentState = 'READY_SEARCHING';
        }
        break;

      case 'ERROR':
        if (event.type === 'RESET' || event.type === 'START_INIT') {
          this.errorMessage = null;
          this.currentState = 'INITIALIZING_CAMERA';
        }
        break;
    }

    if (prevState !== this.currentState) {
      this.notify();
    }

    return this.currentState;
  }
}
