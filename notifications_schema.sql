USE root_learning;

CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    recipient_user_id INT NOT NULL,
    actor_user_id INT NOT NULL,
    type ENUM('followed', 'post_starred', 'commented', 'mentioned') NOT NULL,
    post_id INT NULL,
    blog_id INT NULL,
    code_entry_id INT NULL,
    code_question_id INT NULL,
    episode_id INT NULL,
    comment_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP NULL,
    INDEX idx_notifications_recipient_created (recipient_user_id, created_at),
    INDEX idx_notifications_recipient_read (recipient_user_id, read_at),
    FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (post_id) REFERENCES learning_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE SET NULL,
    FOREIGN KEY (code_entry_id) REFERENCES code_entries(id) ON DELETE SET NULL,
    FOREIGN KEY (code_question_id) REFERENCES code_questions(id) ON DELETE SET NULL,
    FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE SET NULL,
    FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE SET NULL
);

ALTER TABLE notifications
    MODIFY COLUMN type ENUM('followed', 'post_starred', 'commented', 'mentioned') NOT NULL;

ALTER TABLE notifications
    ADD COLUMN blog_id INT NULL,
    ADD COLUMN code_entry_id INT NULL,
    ADD COLUMN code_question_id INT NULL,
    ADD CONSTRAINT fk_notifications_blog_id FOREIGN KEY (blog_id) REFERENCES blogs(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_notifications_code_entry_id FOREIGN KEY (code_entry_id) REFERENCES code_entries(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_notifications_code_question_id FOREIGN KEY (code_question_id) REFERENCES code_questions(id) ON DELETE SET NULL;
