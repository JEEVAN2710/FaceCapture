export interface BackendAntiSpoofModel {
  name: string;
  version: string;
  initialize(): Promise<void>;
  analyze(imageBuffer: Buffer): Promise<{ passed: boolean; score: number; signals: string[] }>;
  dispose(): Promise<void>;
}

export class DefaultBackendPassiveModel implements BackendAntiSpoofModel {
  public readonly name = 'DefaultBackendPAD';
  public readonly version = '1.0.0';

  public async initialize(): Promise<void> {
    return Promise.resolve();
  }

  public async analyze(imageBuffer: Buffer): Promise<{ passed: boolean; score: number; signals: string[] }> {
    // Default baseline validation hook
    return {
      passed: true,
      score: 90,
      signals: [],
    };
  }

  public async dispose(): Promise<void> {
    return Promise.resolve();
  }
}

export const backendPassiveModel = new DefaultBackendPassiveModel();
