import { ResultSetHeader } from 'mysql2/promise';
import { dbPool } from '../config/database';
import { PanDocumentRow, UploadPanDto } from '../types/database';

export class PanRepository {
  /**
   * Insert a new PAN document record
   */
  public async createPanDocument(data: UploadPanDto): Promise<number> {
    const sql = `
      INSERT INTO pan_documents (
        user_id,
        pan_number,
        pan_name,
        pan_image_base64,
        mime_type,
        file_size
      ) VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [result] = await dbPool.execute<ResultSetHeader>(sql, [
      data.userId,
      data.panNumber.trim().toUpperCase(),
      data.panName.trim(),
      data.panImageBase64,
      data.mimeType || 'image/jpeg',
      data.fileSize || 0,
    ]);
    return result.insertId;
  }

  /**
   * Find a PAN document by its ID
   */
  public async findById(id: number): Promise<PanDocumentRow | null> {
    const sql = `SELECT * FROM pan_documents WHERE id = ? LIMIT 1`;
    const [rows] = await dbPool.execute<PanDocumentRow[]>(sql, [id]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Find all PAN documents for a given user ID
   */
  public async findByUserId(userId: number): Promise<PanDocumentRow[]> {
    const sql = `SELECT * FROM pan_documents WHERE user_id = ? ORDER BY id DESC`;
    const [rows] = await dbPool.execute<PanDocumentRow[]>(sql, [userId]);
    return rows;
  }
}

export const panRepository = new PanRepository();
