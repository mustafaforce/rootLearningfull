USE root_learning;

CREATE TABLE IF NOT EXISTS post_participants (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES learning_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS episode_progress (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    episode_id INT NOT NULL,
    user_id INT NOT NULL,
    status ENUM('not_started', 'in_progress', 'done') DEFAULT 'not_started',
    completed_at TIMESTAMP NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE(post_id, episode_id, user_id),
    FOREIGN KEY (post_id) REFERENCES learning_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
