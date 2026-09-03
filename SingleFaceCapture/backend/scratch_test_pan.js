const mysql = require('mysql2/promise');
const path = require('path');

async function testPan41() {
  const pool = mysql.createPool({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'Jeevan@123',
    database: 'face_capture_db'
  });

  try {
    const [pans] = await pool.query('SELECT id, user_id, pan_number, pan_name, LENGTH(pan_image_base64) as img_len FROM pan_documents ORDER BY id DESC LIMIT 2');
    console.log('PAN 41:', pans[0]);

    // Test FaceAPI detection
    const { faceComparisonService } = require('./dist/services/faceComparisonService');
    const [fullPan] = await pool.query('SELECT pan_image_base64 FROM pan_documents WHERE id = ?', [pans[0].id]);
    
    console.log('Extracting PAN face...');
    const result = await faceComparisonService.extractPanFace(fullPan[0].pan_image_base64);
    console.log('extractPanFace result:');
    console.log('faceDetected:', result.faceDetected);
    console.log('hasDescriptor:', !!result.descriptor);
    console.log('croppedFaceBase64 length:', result.croppedFaceBase64 ? result.croppedFaceBase64.length : 0);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

testPan41();
