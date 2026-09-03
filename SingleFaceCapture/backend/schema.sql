-- ==============================================================================
-- SingleFaceCapture Biometric KYC — MySQL Database Schema
-- Database: face_capture_db
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS face_capture_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE face_capture_db;

-- 1. Users Table (Core identity record)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. PAN Documents Table (Uploaded PAN card document & parsed metadata)
CREATE TABLE IF NOT EXISTS pan_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pan_number VARCHAR(10) NOT NULL,
  pan_name VARCHAR(150) DEFAULT NULL,
  pan_image_base64 LONGTEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT 'image/jpeg',
  file_size INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_pan_number (pan_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Face Captures Table (Verified live biometric portrait & telemetry)
CREATE TABLE IF NOT EXISTS face_captures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  image_base64 LONGTEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT 'image/jpeg',
  file_size INT DEFAULT NULL,
  quality_score DECIMAL(5,2) DEFAULT NULL,
  brightness_score DECIMAL(5,2) DEFAULT NULL,
  sharpness_score DECIMAL(5,2) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_face_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Face Verifications Table (128-D Biometric comparison decision & score)
CREATE TABLE IF NOT EXISTS face_verifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pan_document_id INT NOT NULL,
  face_capture_id INT NOT NULL,
  match_score DECIMAL(8,5) DEFAULT NULL,
  threshold DECIMAL(8,5) DEFAULT 80.00000,
  matched TINYINT(1) DEFAULT 0,
  status ENUM('PENDING','PROCESSING','MATCHED','NOT_MATCHED','FAILED') DEFAULT 'PENDING',
  failure_reason VARCHAR(500) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (pan_document_id) REFERENCES pan_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (face_capture_id) REFERENCES face_captures(id) ON DELETE CASCADE,
  INDEX idx_verif_user (user_id),
  INDEX idx_verif_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
