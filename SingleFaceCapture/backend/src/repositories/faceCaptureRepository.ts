import { ResultSetHeader } from 'mysql2/promise';
import { dbPool } from '../config/database';
import { CreateFaceCaptureDto, FaceCaptureRow } from '../types/database';

export class FaceCaptureRepository {
  /**
   * Insert a new face capture record
   */
  public async createFaceCapture(data: CreateFaceCaptureDto): Promise<number> {
    const sql = `
      INSERT INTO face_captures (
        user_id,
        image_base64,
        mime_type,
        file_size,
        quality_score,
        brightness_score,
        sharpness_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await dbPool.execute<ResultSetHeader>(sql, [
      data.userId,
      data.imageBase64,
      data.mimeType || 'image/jpeg',
      data.fileSize || 0,
      data.qualityScore ?? null,
      data.brightnessScore ?? null,
      data.sharpnessScore ?? null,
    ]);
    return result.insertId;
  }

  /**
   * Find a face capture by ID
   */
  public async findById(id: number): Promise<FaceCaptureRow | null> {
    const sql = `SELECT * FROM face_captures WHERE id = ? LIMIT 1`;
    const [rows] = await dbPool.execute<FaceCaptureRow[]>(sql, [id]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Find all face captures for a user
   */
  public async findByUserId(userId: number): Promise<FaceCaptureRow[]> {
    const sql = `SELECT * FROM face_captures WHERE user_id = ? ORDER BY id DESC`;
    const [rows] = await dbPool.execute<FaceCaptureRow[]>(sql, [userId]);
    return rows;
  }
}

export const faceCaptureRepository = new FaceCaptureRepository();
