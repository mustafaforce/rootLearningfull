USE root_learning;

-- Update users table with extra fields
ALTER TABLE users
  ADD COLUMN website_url VARCHAR(255) DEFAULT NULL,
  ADD COLUMN twitter_url VARCHAR(255) DEFAULT NULL,
  ADD COLUMN github_url VARCHAR(255) DEFAULT NULL,
  ADD COLUMN linkedin_url VARCHAR(255) DEFAULT NULL;
