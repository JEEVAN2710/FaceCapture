import {
  FaceLandmarker,
  FilesetResolver,
  FaceLandmarkerResult,
} from '@mediapipe/tasks-vision';

class FaceLandmarkerService {
  private landmarker: FaceLandmarker | null = null;
  private isInitializing = false;
  private initPromise: Promise<FaceLandmarker> | null = null;

  /**
   * Initializes the MediaPipe Face Landmarker with WASM fileset
   */
  public async initialize(): Promise<FaceLandmarker> {
    if (this.landmarker) {
      return this.landmarker;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.isInitializing = true;

    this.initPromise = (async () => {
      try {
        const wasmCdn =
          import.meta.env.VITE_MEDIAPIPE_WASM_CDN ||
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
        const modelUrl =
          import.meta.env.VITE_MEDIAPIPE_MODEL_URL ||
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

        const vision = await FilesetResolver.forVisionTasks(wasmCdn);

        try {
          this.landmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: modelUrl,
              delegate: 'GPU',
            },
            outputFaceBlendshapes: true, // Enables high-precision neural blink & eye state tracking
            outputFacialTransformationMatrixes: true, // Enables precise 3D head pose matrix
            runningMode: 'VIDEO',
            numFaces: 2, // Detect up to 2 faces to flag multiple people while preserving 60 FPS mobile performance
            minFaceDetectionConfidence: 0.45, // Continuous stable tracking during head turns
            minFacePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });
        } catch (gpuErr) {
          console.warn('GPU delegate failed on device, falling back to CPU delegate:', gpuErr);
          this.landmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: modelUrl,
              delegate: 'CPU',
            },
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
            runningMode: 'VIDEO',
            numFaces: 1,
            minFaceDetectionConfidence: 0.45,
            minFacePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });
        }

        this.isInitializing = false;
        return this.landmarker;
      } catch (err) {
        this.isInitializing = false;
        this.initPromise = null;
        console.error('Failed to initialize MediaPipe Face Landmarker:', err);
        throw err;
      }
    })();

    return this.initPromise;
  }

  /**
   * Detects facial landmarks in a single video frame
   */
  public detectForVideo(
    videoElement: HTMLVideoElement,
    timestampMs: number
  ): FaceLandmarkerResult | null {
    if (!this.landmarker || videoElement.readyState < 2) {
      return null;
    }

    try {
      return this.landmarker.detectForVideo(videoElement, timestampMs);
    } catch (err) {
      console.warn('MediaPipe detectForVideo error:', err);
      return null;
    }
  }

  public isReady(): boolean {
    return this.landmarker !== null && !this.isInitializing;
  }

  public dispose(): void {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
    this.initPromise = null;
    this.isInitializing = false;
  }
}

export const faceLandmarkerService = new FaceLandmarkerService();
