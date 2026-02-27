CREATE DATABASE IF NOT EXISTS frc_dashboard CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE frc_dashboard;

CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    type ENUM('normal', 'progress') NOT NULL DEFAULT 'normal',
    size ENUM('small', 'medium', 'big') NOT NULL,
    department VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    assigned_to JSON,
    deadline_start DATE,
    deadline_end DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
