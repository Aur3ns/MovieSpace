const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

async function main() {
    const movies = JSON.parse(
        fs.readFileSync(path.join(__dirname, "..", "data", "movies_seed.json"), "utf8")
    );

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || "localhost",
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "moviespace"
    });

    const sql = `
        INSERT INTO catalog_movies (
            tmdb_id, imdb_id, title, original_title, overview,
            release_date, release_year, runtime, vote_average,
            vote_count, popularity, poster_path, backdrop_path,
            genres, original_language
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            title = VALUES(title),
            overview = VALUES(overview),
            vote_average = VALUES(vote_average),
            vote_count = VALUES(vote_count),
            popularity = VALUES(popularity),
            poster_path = VALUES(poster_path)
    `;

    for (const movie of movies) {
        await connection.execute(sql, [
            movie.tmdbId,
            movie.imdbId || null,
            movie.title,
            movie.originalTitle || movie.title,
            movie.overview,
            movie.releaseDate,
            movie.year,
            movie.runtime || null,
            movie.voteAverage,
            movie.voteCount,
            movie.popularity,
            movie.posterPath,
            movie.backdropPath || null,
            movie.genres.join(", "),
            movie.language || null
        ]);
    }

    console.log(`${movies.length} movies imported.`);
    await connection.end();
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
