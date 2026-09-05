import { ResultSetHeader } from 'mysql2/promise';
import { dbPool } from '../config/database';
import { CreateVerificationDto, FaceVerificationRow } from '../types/database';

export class VerificationRepository {
  /**
   * Insert a new verification record with PENDING status
   */
  public async createVerification(data: CreateVerificationDto): Promise<number> {
    const sql = `
      INSERT INTO face_verifications (
        user_id,
        pan_document_id,
        face_capture_id,
        match_score,
        threshold,
        matched,
        status,
        failure_reason
      ) VALUES (?, ?, ?, NULL, 80.00, 0, 'PENDING', NULL)
    `;
    const [result] = await dbPool.execute<ResultSetHeader>(sql, [
      data.userId,
      data.panDocumentId,
      data.faceCaptureId,
    ]);
    return result.insertId;
  }

  /**
   * Find verification by ID
   */
  public async findById(id: number): Promise<FaceVerificationRow | null> {
    const sql = `SELECT * FROM face_verifications WHERE id = ? LIMIT 1`;
    const [rows] = await dbPool.execute<FaceVerificationRow[]>(sql, [id]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Find verifications by User ID
   */
  public async findByUserId(userId: number): Promise<FaceVerificationRow[]> {
    const sql = `SELECT * FROM face_verifications WHERE user_id = ? ORDER BY id DESC`;
    const [rows] = await dbPool.execute<FaceVerificationRow[]>(sql, [userId]);
    return rows;
  }

  /**
   * Update verification record with match result or bypass state
   */
  public async updateVerificationResult(
    id: number,
    data: {
      matchScore?: number | null;
      threshold?: number;
      matched?: boolean;
      status: 'PENDING' | 'PROCESSING' | 'MATCHED' | 'NOT_MATCHED' | 'FAILED' | 'BYPASSED' | 'DISABLED';
      failureReason?: string | null;
    }
  ): Promise<void> {
    const sql = `
      UPDATE face_verifications 
      SET match_score = ?, 
          threshold = COALESCE(?, threshold), 
          matched = ?, 
          status = ?, 
          failure_reason = ? 
      WHERE id = ?
    `;
    await dbPool.execute(sql, [
      data.matchScore ?? null,
      data.threshold ?? null,
      data.matched !== undefined ? (data.matched ? 1 : 0) : 0,
      data.status,
      data.failureReason ?? null,
      id,
    ]);
  }
}

export const verificationRepository = new VerificationRepository();
