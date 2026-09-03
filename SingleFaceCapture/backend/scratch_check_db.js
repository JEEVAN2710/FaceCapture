const mysql = require('mysql2/promise');

async function test() {
  const pool = mysql.createPool({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'Jeevan@123',
    database: 'face_capture_db'
  });

  try {
    const [pans] = await pool.query('SELECT id, user_id, pan_number, pan_name, LENGTH(pan_image_base64) as img_len, created_at FROM pan_documents ORDER BY id DESC LIMIT 5');
    console.log('Latest PAN Documents:');
    console.table(pans);

    const [captures] = await pool.query('SELECT id, user_id, quality_score, LENGTH(image_base64) as img_len, created_at FROM face_captures ORDER BY id DESC LIMIT 5');
    console.log('\nLatest Face Captures:');
    console.table(captures);

    const [verifs] = await pool.query('SELECT id, user_id, pan_document_id, face_capture_id, match_score, threshold, matched, status, failure_reason, created_at FROM face_verifications ORDER BY id DESC LIMIT 5');
    console.log('\nLatest Verifications:');
    console.table(verifs);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

test();
