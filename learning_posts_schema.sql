USE root_learning;

CREATE TABLE IF NOT EXISTS learning_posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    source_type ENUM('youtube', 'udemy', 'other') DEFAULT 'other',
    source_url VARCHAR(255),
    cover_url VARCHAR(255),
    visibility ENUM('public', 'unlisted') DEFAULT 'public',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);
