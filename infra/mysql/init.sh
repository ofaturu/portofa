#!/bin/bash
set -euo pipefail

mysql -u root -p"${MYSQL_ROOT_PASSWORD}" <<EOSQL
CREATE DATABASE IF NOT EXISTS portofa_auth CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS portofa_showcase CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS portofa_interaction CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS '${DB_AUTH_USER}'@'%' IDENTIFIED BY '${DB_AUTH_PASSWORD}';
CREATE USER IF NOT EXISTS '${DB_SHOWCASE_USER}'@'%' IDENTIFIED BY '${DB_SHOWCASE_PASSWORD}';
CREATE USER IF NOT EXISTS '${DB_INTERACTION_USER}'@'%' IDENTIFIED BY '${DB_INTERACTION_PASSWORD}';

GRANT ALL PRIVILEGES ON portofa_auth.* TO '${DB_AUTH_USER}'@'%';
GRANT ALL PRIVILEGES ON portofa_showcase.* TO '${DB_SHOWCASE_USER}'@'%';
GRANT ALL PRIVILEGES ON portofa_interaction.* TO '${DB_INTERACTION_USER}'@'%';
FLUSH PRIVILEGES;

USE portofa_auth;
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('creator', 'player', 'admin') NOT NULL DEFAULT 'creator',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

USE portofa_showcase;
CREATE TABLE IF NOT EXISTS works (
  id CHAR(36) PRIMARY KEY,
  slug VARCHAR(160) NOT NULL UNIQUE,
  author_id CHAR(36) NOT NULL,
  author_name VARCHAR(100) NOT NULL,
  category ENUM('game-indie', 'ui-ux-design', 'illustration-3d', 'photography', 'web-software-iot') NOT NULL,
  title VARCHAR(180) NOT NULL,
  summary VARCHAR(320) NOT NULL,
  description TEXT NOT NULL,
  tags JSON NOT NULL,
  metadata JSON NOT NULL,
  external_url VARCHAR(500) NULL,
  repo_url VARCHAR(500) NULL,
  cover_image_url VARCHAR(500) NULL,
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_works_category_created (category, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS devlogs (
  id CHAR(36) PRIMARY KEY,
  work_id CHAR(36) NOT NULL,
  title VARCHAR(180) NOT NULL,
  version_tag VARCHAR(40) NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_devlogs_work FOREIGN KEY (work_id) REFERENCES works(id) ON DELETE CASCADE
) ENGINE=InnoDB;

USE portofa_interaction;
CREATE TABLE IF NOT EXISTS work_upvotes (
  work_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (work_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS work_comments (
  id CHAR(36) PRIMARY KEY,
  work_id CHAR(36) NOT NULL,
  author_id CHAR(36) NOT NULL,
  author_name VARCHAR(100) NOT NULL,
  body TEXT NOT NULL,
  status ENUM('visible', 'flagged', 'removed') NOT NULL DEFAULT 'visible',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_comments_work (work_id, created_at)
) ENGINE=InnoDB;
EOSQL
