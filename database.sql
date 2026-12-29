CREATE DATABASE IF NOT EXISTS moviespace
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE moviespace;

DROP TABLE IF EXISTS movie_comments;
DROP TABLE IF EXISTS profile_comments;
DROP TABLE IF EXISTS top_movies;
DROP TABLE IF EXISTS user_movies;
DROP TABLE IF EXISTS catalog_movies;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    bio TEXT,
    favorite_genres VARCHAR(255),
    mood VARCHAR(80) DEFAULT 'Cinematic',
    current_status VARCHAR(180) DEFAULT 'Exploring MovieSpace',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE catalog_movies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tmdb_id INT NOT NULL UNIQUE,
    imdb_id VARCHAR(20),
    title VARCHAR(255) NOT NULL,
    original_title VARCHAR(255),
    overview TEXT,
    release_date DATE,
    release_year INT,
    runtime INT,
    vote_average DECIMAL(3,1),
    vote_count INT DEFAULT 0,
    popularity DECIMAL(12,3) DEFAULT 0,
    poster_path VARCHAR(255),
    backdrop_path VARCHAR(255),
    genres VARCHAR(255),
    original_language VARCHAR(10),
    INDEX idx_catalog_title (title),
    INDEX idx_catalog_popularity (popularity),
    INDEX idx_catalog_year (release_year)
);

CREATE TABLE user_movies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    catalog_movie_id INT NULL,
    custom_title VARCHAR(255),
    custom_image_url TEXT,
    personal_rating INT NULL,
    personal_review TEXT,
    source ENUM('catalog', 'manual') NOT NULL DEFAULT 'catalog',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_movies_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_movies_catalog
        FOREIGN KEY (catalog_movie_id) REFERENCES catalog_movies(id)
        ON DELETE SET NULL,
    UNIQUE KEY unique_catalog_save (user_id, catalog_movie_id)
);

CREATE TABLE top_movies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    user_movie_id INT NOT NULL,
    position_number TINYINT NOT NULL,
    CONSTRAINT fk_top_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_top_movie
        FOREIGN KEY (user_movie_id) REFERENCES user_movies(id)
        ON DELETE CASCADE,
    UNIQUE KEY unique_top_position (user_id, position_number),
    UNIQUE KEY unique_top_movie (user_id, user_movie_id),
    CHECK (position_number BETWEEN 1 AND 8)
);

CREATE TABLE profile_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    profile_user_id INT NOT NULL,
    author_user_id INT NOT NULL,
    comment_text VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_comment_profile
        FOREIGN KEY (profile_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_comment_author
        FOREIGN KEY (author_user_id) REFERENCES users(id) ON DELETE CASCADE
);


CREATE TABLE movie_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    movie_tmdb_id INT NOT NULL,
    movie_title VARCHAR(255) NOT NULL,
    movie_poster_url TEXT,
    author_user_id INT NOT NULL,
    comment_text VARCHAR(1000) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_movie_comment_author
        FOREIGN KEY (author_user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_movie_comments_tmdb (movie_tmdb_id),
    INDEX idx_movie_comments_created (created_at)
);
