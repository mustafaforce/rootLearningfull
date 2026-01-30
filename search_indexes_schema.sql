USE root_learning;

ALTER TABLE learning_posts
    ADD INDEX idx_learning_posts_category (category),
    ADD FULLTEXT INDEX ft_learning_posts (title, category, description);

ALTER TABLE users
    ADD FULLTEXT INDEX ft_users_name (name);
