USE root_learning;

CREATE TABLE IF NOT EXISTS post_assets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    owner_user_id INT NOT NULL,
    file_url VARCHAR(512) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_post_assets_post (post_id),
    INDEX idx_post_assets_owner (owner_user_id),
    FOREIGN KEY (post_id) REFERENCES learning_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);
