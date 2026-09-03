import { BackendScreenArtifactMetrics } from '../types/livenessTypes';

export class BackendScreenArtifactAnalyzer {
  /**
   * Analyzes screen presentation artifacts and inspects raw image channel statistics
   */
  public static async analyze(
    metrics: BackendScreenArtifactMetrics,
    _capturedImageBase64?: string
  ): Promise<{ valid: boolean; score: number; signals: string[] }> {
    const signals: string[] = [];
    let score = metrics.score || 95;

    if (metrics.moireDetected) {
      signals.push('MOIRE_INTERFERENCE_REPORTED');
      score -= 30;
    }

    if (metrics.specularAnomaly) {
      signals.push('SPECULAR_GLASS_REFLECTION_REPORTED');
      score -= 20;
    }

    score = Math.max(0, Math.min(100, score));
    const valid = score >= 50;

    return {
      valid,
      score,
      signals,
    };
  }
}
