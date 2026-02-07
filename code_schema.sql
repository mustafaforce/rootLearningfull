USE root_learning;

CREATE TABLE IF NOT EXISTS code_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_user_id INT NOT NULL,
    type ENUM('debug_diary','build_log','code_snippet','tech_stack','peer_review') NOT NULL,
    title VARCHAR(255) NOT NULL,
    summary VARCHAR(500),
    body_html LONGTEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_code_entries_owner (owner_user_id),
    INDEX idx_code_entries_type (type),
    FULLTEXT INDEX ft_code_entries (title, summary, body_html),
    FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS code_blocks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    entry_id INT NOT NULL,
    language VARCHAR(50) NOT NULL,
    code_text LONGTEXT NOT NULL,
    position INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_code_blocks_entry (entry_id),
    FOREIGN KEY (entry_id) REFERENCES code_entries(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS code_tags (
    id INT AUTO_INCREMENT PRIMARY KEY,
    label VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS code_entry_tags (
    entry_id INT NOT NULL,
    tag_id INT NOT NULL,
    PRIMARY KEY (entry_id, tag_id),
    INDEX idx_code_entry_tags_tag (tag_id),
    FOREIGN KEY (entry_id) REFERENCES code_entries(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES code_tags(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS code_entry_saves (
    entry_id INT NOT NULL,
    user_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (entry_id, user_id),
    INDEX idx_code_entry_saves_user (user_id, created_at),
    FOREIGN KEY (entry_id) REFERENCES code_entries(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS code_entry_reactions (
    entry_id INT NOT NULL,
    user_id INT NOT NULL,
    reaction_type ENUM('helpful','inspiring','tried_it') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (entry_id, user_id),
    INDEX idx_code_entry_reactions_entry (entry_id, reaction_type),
    INDEX idx_code_entry_reactions_user (user_id),
    FOREIGN KEY (entry_id) REFERENCES code_entries(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS code_questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    body_html LONGTEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_code_questions_owner (owner_user_id),
    FULLTEXT INDEX ft_code_questions (title, body_html),
    FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS code_answers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    question_id INT NOT NULL,
    owner_user_id INT NOT NULL,
    body_html LONGTEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_code_answers_question (question_id),
    FOREIGN KEY (question_id) REFERENCES code_questions(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS code_question_tags (
    question_id INT NOT NULL,
    tag_id INT NOT NULL,
    PRIMARY KEY (question_id, tag_id),
    INDEX idx_code_question_tags_tag (tag_id),
    FOREIGN KEY (question_id) REFERENCES code_questions(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES code_tags(id) ON DELETE CASCADE
);
