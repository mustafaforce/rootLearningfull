USE root_learning;

CREATE TABLE IF NOT EXISTS episodes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    idx INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    episode_url VARCHAR(255),
    duration_seconds INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(post_id, idx),
    FOREIGN KEY (post_id) REFERENCES learning_posts(id) ON DELETE CASCADE
);
