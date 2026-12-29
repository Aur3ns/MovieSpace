const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");
const { randomBytes } = require("node:crypto");
require("dotenv").config();

const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const demoMode = String(process.env.USE_DEMO_DATA || "").toLowerCase() === "true";

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 8
    }
}));
app.use(express.static(path.join(__dirname, "public")));

let pool = null;
if (!demoMode) {
    pool = mysql.createPool({
        host: process.env.DB_HOST || "localhost",
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "moviespace",
        waitForConnections: true,
        connectionLimit: 10
    });
}

const seedMovies = JSON.parse(
    fs.readFileSync(path.join(__dirname, "data", "movies_seed.json"), "utf8")
);

const demo = {
    nextUserId: 3,
    nextUserMovieId: 8,
    nextCommentId: 4,
    nextMovieCommentId: 4,
    users: [
        {
            id: 1,
            firstName: "Chadi",
            lastName: "MovieFan",
            email: "chadi@example.com",
            username: "chadi",
            passwordHash: bcrypt.hashSync("MovieSpace1!", 10),
            avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=80",
            bio: "Engineering student, movie lover and nostalgic web design enthusiast.",
            favoriteGenres: "Sci-Fi, Animation, Classics, Action",
            mood: "Cinematic",
            currentStatus: "Watching Blade Runner 2049",
            createdAt: "2026-07-20T12:00:00.000Z"
        },
        {
            id: 2,
            firstName: "Stan",
            lastName: "Cinema",
            email: "stan@example.com",
            username: "stan",
            passwordHash: bcrypt.hashSync("MovieSpace1!", 10),
            avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=500&q=80",
            bio: "Animation, fantasy and long movie marathons.",
            favoriteGenres: "Animation, Fantasy, Adventure",
            mood: "Epic",
            currentStatus: "Rewatching The Return of the King",
            createdAt: "2026-07-19T12:00:00.000Z"
        }
    ],
    userMovies: [],
    topMovies: [],
    movieComments: [
        { id: 1, movieTmdbId: 335984, movieTitle: "Blade Runner 2049", moviePosterUrl: "", authorUserId: 2, commentText: "The atmosphere and cinematography are incredible.", createdAt: "2026-07-22T16:00:00.000Z" },
        { id: 2, movieTmdbId: 335984, movieTitle: "Blade Runner 2049", moviePosterUrl: "", authorUserId: 1, commentText: "One of my favorite science-fiction movies.", createdAt: "2026-07-22T17:00:00.000Z" },
        { id: 3, movieTmdbId: 11, movieTitle: "Star Wars", moviePosterUrl: "", authorUserId: 2, commentText: "A classic that still works today.", createdAt: "2026-07-21T15:00:00.000Z" }
    ],
    comments: [
        {
            id: 1,
            profileUserId: 1,
            authorUserId: 2,
            commentText: "Great profile! Your Top 8 is excellent.",
            createdAt: "2026-07-22T15:20:00.000Z"
        }
    ]
};

for (let i = 0; i < 7; i += 1) {
    demo.userMovies.push({
        id: demo.nextUserMovieId++,
        userId: 1,
        catalogMovieId: seedMovies[i].tmdbId,
        source: "catalog",
        customTitle: null,
        customImageUrl: null,
        personalRating: 8 + (i % 3),
        personalReview: "One of my favorite movies.",
        createdAt: new Date(Date.now() - i * 86400000).toISOString()
    });
    demo.topMovies.push({
        userId: 1,
        userMovieId: demo.userMovies[i].id,
        position: i + 1
    });
}

function cleanUser(user) {
    if (!user) return null;
    return {
        id: user.id,
        firstName: user.firstName ?? user.first_name,
        lastName: user.lastName ?? user.last_name,
        email: user.email,
        username: user.username,
        avatarUrl: user.avatarUrl ?? user.avatar_url ?? "",
        bio: user.bio ?? "",
        favoriteGenres: user.favoriteGenres ?? user.favorite_genres ?? "",
        mood: user.mood ?? "Cinematic",
        currentStatus: user.currentStatus ?? user.current_status ?? "",
        createdAt: user.createdAt ?? user.created_at
    };
}

function requireLogin(request, response, next) {
    if (!request.session.userId) {
        return response.status(401).json({ message: "Please log in first." });
    }
    next();
}

function validEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ""));
}

function validPassword(password) {
    return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(
        String(password || "")
    );
}

function posterUrl(movie) {
    const pathValue = movie.posterPath ?? movie.poster_path;
    const tmdbId = movie.tmdbId ?? movie.tmdb_id ?? movie.id;

    if (pathValue && tmdbId) {
        const extension = path.extname(pathValue) || ".jpg";
        const localPoster = path.join(
            __dirname,
            "public",
            "posters",
            `${tmdbId}${extension}`
        );

        if (fs.existsSync(localPoster)) {
            return `/posters/${tmdbId}${extension}`;
        }
    }

    return pathValue
        ? `https://image.tmdb.org/t/p/w500${pathValue}`
        : "/assets/no-poster.svg";
}

function normalizeCatalogMovie(movie) {
    return {
        id: movie.id ?? movie.tmdbId ?? movie.tmdb_id,
        tmdbId: movie.tmdbId ?? movie.tmdb_id ?? movie.id,
        imdbId: movie.imdbId ?? movie.imdb_id ?? "",
        title: movie.title,
        originalTitle: movie.originalTitle ?? movie.original_title ?? movie.title,
        overview: movie.overview || "",
        year: movie.year ?? movie.release_year ??
            Number(String(movie.releaseDate ?? movie.release_date ?? "").slice(0, 4)),
        releaseDate: movie.releaseDate ?? movie.release_date ?? "",
        runtime: movie.runtime,
        voteAverage: Number(movie.voteAverage ?? movie.vote_average ?? 0),
        voteCount: Number(movie.voteCount ?? movie.vote_count ?? 0),
        popularity: Number(movie.popularity ?? 0),
        genres: Array.isArray(movie.genres)
            ? movie.genres
            : String(movie.genres || "").split(",").map(x => x.trim()).filter(Boolean),
        posterPath: movie.posterPath ?? movie.poster_path ?? "",
        posterUrl: posterUrl(movie)
    };
}

async function getCurrentUser(userId) {
    if (demoMode) {
        return cleanUser(demo.users.find(user => user.id === Number(userId)));
    }
    const [rows] = await pool.execute("SELECT * FROM users WHERE id = ?", [userId]);
    return cleanUser(rows[0]);
}

app.get("/api/health", async (request, response) => {
    if (demoMode) {
        return response.json({ status: "ok", mode: "demo", movies: seedMovies.length });
    }
    try {
        await pool.query("SELECT 1");
        response.json({ status: "ok", mode: "mysql" });
    } catch (error) {
        response.status(500).json({ status: "error", message: error.message });
    }
});

app.post("/api/auth/register", async (request, response) => {
    const {
        firstName, lastName, email, username,
        password, confirmPassword, avatarUrl, bio, favoriteGenres
    } = request.body;

    if (!firstName || !lastName || !email || !username || !password || !confirmPassword) {
        return response.status(400).json({ message: "Please complete all required fields." });
    }
    if (!validEmail(email)) {
        return response.status(400).json({ message: "Please enter a valid email address." });
    }
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
        return response.status(400).json({
            message: "Username must contain 3 to 20 letters, numbers or underscores."
        });
    }
    if (password !== confirmPassword) {
        return response.status(400).json({ message: "Passwords do not match." });
    }
    if (!validPassword(password)) {
        return response.status(400).json({
            message: "Password needs 8 characters, upper/lowercase, a number and a symbol."
        });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (demoMode) {
        const duplicate = demo.users.some(user =>
            user.username.toLowerCase() === username.toLowerCase()
            || user.email.toLowerCase() === email.toLowerCase()
        );
        if (duplicate) {
            return response.status(409).json({ message: "Username or email already exists." });
        }

        const user = {
            id: demo.nextUserId++,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
            username: username.trim(),
            passwordHash,
            avatarUrl: avatarUrl || "",
            bio: bio || "",
            favoriteGenres: favoriteGenres || "",
            mood: "Cinematic",
            currentStatus: "New to MovieSpace",
            createdAt: new Date().toISOString()
        };
        demo.users.push(user);
        request.session.userId = user.id;
        return response.status(201).json({
            message: "Welcome to MovieSpace!",
            user: cleanUser(user)
        });
    }

    try {
        const [result] = await pool.execute(
            `INSERT INTO users
             (first_name, last_name, email, username, password_hash,
              avatar_url, bio, favorite_genres)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                firstName.trim(), lastName.trim(), email.trim(), username.trim(),
                passwordHash, avatarUrl || null, bio || null, favoriteGenres || null
            ]
        );
        request.session.userId = result.insertId;
        response.status(201).json({
            message: "Welcome to MovieSpace!",
            user: await getCurrentUser(result.insertId)
        });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return response.status(409).json({ message: "Username or email already exists." });
        }
        console.error(error);
        response.status(500).json({ message: "Registration failed." });
    }
});

app.post("/api/auth/login", async (request, response) => {
    const { username, password } = request.body;
    if (!username || !password) {
        return response.status(400).json({ message: "Username and password are required." });
    }

    let user;
    if (demoMode) {
        user = demo.users.find(item =>
            item.username.toLowerCase() === String(username).toLowerCase()
        );
    } else {
        const [rows] = await pool.execute(
            "SELECT * FROM users WHERE username = ?",
            [username]
        );
        user = rows[0];
    }

    const hash = user?.passwordHash ?? user?.password_hash;
    if (!user || !(await bcrypt.compare(password, hash))) {
        return response.status(401).json({ message: "Incorrect username or password." });
    }

    request.session.userId = user.id;
    response.json({ message: "Login successful.", user: cleanUser(user) });
});

app.post("/api/auth/logout", (request, response) => {
    request.session.destroy(() => {
        response.json({ message: "You are now logged out." });
    });
});

app.get("/api/auth/me", async (request, response) => {
    if (!request.session.userId) {
        return response.json({ user: null });
    }
    response.json({ user: await getCurrentUser(request.session.userId) });
});

app.get("/api/profile", requireLogin, async (request, response) => {
    response.json({ user: await getCurrentUser(request.session.userId) });
});

app.put("/api/profile", requireLogin, async (request, response) => {
    const { firstName, lastName, email, avatarUrl, bio, favoriteGenres, mood, currentStatus } =
        request.body;

    if (!firstName || !lastName || !validEmail(email)) {
        return response.status(400).json({ message: "Name and a valid email are required." });
    }

    if (demoMode) {
        const user = demo.users.find(item => item.id === request.session.userId);
        const duplicate = demo.users.some(item =>
            item.id !== user.id && item.email.toLowerCase() === email.toLowerCase()
        );
        if (duplicate) {
            return response.status(409).json({ message: "This email is already used." });
        }
        Object.assign(user, {
            firstName, lastName, email, avatarUrl, bio,
            favoriteGenres, mood, currentStatus
        });
        return response.json({ message: "Profile updated.", user: cleanUser(user) });
    }

    try {
        await pool.execute(
            `UPDATE users SET
                first_name = ?, last_name = ?, email = ?, avatar_url = ?,
                bio = ?, favorite_genres = ?, mood = ?, current_status = ?
             WHERE id = ?`,
            [
                firstName, lastName, email, avatarUrl || null,
                bio || null, favoriteGenres || null, mood || null,
                currentStatus || null, request.session.userId
            ]
        );
        response.json({
            message: "Profile updated.",
            user: await getCurrentUser(request.session.userId)
        });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return response.status(409).json({ message: "This email is already used." });
        }
        response.status(500).json({ message: "Profile update failed." });
    }
});

app.delete("/api/profile", requireLogin, async (request, response) => {
    const userId = request.session.userId;
    if (demoMode) {
        demo.users = demo.users.filter(user => user.id !== userId);
        demo.userMovies = demo.userMovies.filter(movie => movie.userId !== userId);
        demo.topMovies = demo.topMovies.filter(item => item.userId !== userId);
        demo.comments = demo.comments.filter(comment =>
            comment.profileUserId !== userId && comment.authorUserId !== userId
        );
        demo.movieComments = demo.movieComments.filter(comment =>
            comment.authorUserId !== userId
        );
    } else {
        await pool.execute("DELETE FROM users WHERE id = ?", [userId]);
    }
    request.session.destroy(() => {
        response.json({ message: "Account deleted." });
    });
});

app.get("/api/catalog", async (request, response) => {
    const page = Math.max(1, Number(request.query.page || 1));
    const limit = Math.min(24, Math.max(4, Number(request.query.limit || 12)));
    const search = String(request.query.search || "").trim();
    const offset = (page - 1) * limit;

    if (demoMode) {
        let rows = seedMovies;
        if (search) {
            const needle = search.toLowerCase();
            rows = rows.filter(movie =>
                movie.title.toLowerCase().includes(needle)
                || movie.overview.toLowerCase().includes(needle)
                || movie.genres.join(" ").toLowerCase().includes(needle)
            );
        }
        const items = rows.slice(offset, offset + limit).map(normalizeCatalogMovie);
        return response.json({
            items,
            page,
            hasMore: offset + limit < rows.length,
            total: rows.length
        });
    }

    const values = [];
    let where = "";
    if (search) {
        where = "WHERE title LIKE ? OR genres LIKE ? OR overview LIKE ?";
        values.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [rows] = await pool.query(
        `SELECT * FROM catalog_movies
         ${where}
         ORDER BY popularity DESC, vote_count DESC
         LIMIT ? OFFSET ?`,
        [...values, limit, offset]
    );
    const [countRows] = await pool.query(
        `SELECT COUNT(*) AS total FROM catalog_movies ${where}`,
        values
    );
    const total = Number(countRows[0].total);

    response.json({
        items: rows.map(normalizeCatalogMovie),
        page,
        hasMore: offset + limit < total,
        total
    });
});

app.get("/api/catalog/random", async (request, response) => {
    const limit = Math.min(12, Math.max(1, Number(request.query.limit || 6)));
    if (demoMode) {
        const shuffled = [...seedMovies].sort(() => Math.random() - 0.5).slice(0, limit);
        return response.json({ items: shuffled.map(normalizeCatalogMovie) });
    }
    const [rows] = await pool.query(
        "SELECT * FROM catalog_movies ORDER BY RAND() LIMIT ?",
        [limit]
    );
    response.json({ items: rows.map(normalizeCatalogMovie) });
});

app.post("/api/movies/save-catalog", requireLogin, async (request, response) => {
    const catalogMovieId = Number(request.body.catalogMovieId);
    if (!catalogMovieId) {
        return response.status(400).json({ message: "Movie ID is required." });
    }

    if (demoMode) {
        const movie = seedMovies.find(item => item.tmdbId === catalogMovieId);
        if (!movie) return response.status(404).json({ message: "Movie not found." });

        const duplicate = demo.userMovies.some(item =>
            item.userId === request.session.userId
            && item.catalogMovieId === catalogMovieId
        );
        if (duplicate) {
            return response.status(409).json({ message: "Movie already saved." });
        }
        const saved = {
            id: demo.nextUserMovieId++,
            userId: request.session.userId,
            catalogMovieId,
            source: "catalog",
            customTitle: null,
            customImageUrl: null,
            personalRating: null,
            personalReview: "",
            createdAt: new Date().toISOString()
        };
        demo.userMovies.push(saved);
        return response.status(201).json({ message: "Movie added to My Movies." });
    }

    try {
        const [catalogRows] = await pool.execute(
            "SELECT id FROM catalog_movies WHERE id = ? OR tmdb_id = ? LIMIT 1",
            [catalogMovieId, catalogMovieId]
        );
        if (!catalogRows[0]) {
            return response.status(404).json({ message: "Movie not found." });
        }
        await pool.execute(
            `INSERT INTO user_movies (user_id, catalog_movie_id, source)
             VALUES (?, ?, 'catalog')`,
            [request.session.userId, catalogRows[0].id]
        );
        response.status(201).json({ message: "Movie added to My Movies." });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return response.status(409).json({ message: "Movie already saved." });
        }
        response.status(500).json({ message: "Could not save movie." });
    }
});

app.post("/api/movies/manual", requireLogin, async (request, response) => {
    const { title, imageUrl, personalRating, personalReview } = request.body;
    if (!title || !/^https?:\/\//i.test(String(imageUrl || ""))) {
        return response.status(400).json({
            message: "A title and valid http(s) image URL are required."
        });
    }

    if (demoMode) {
        demo.userMovies.push({
            id: demo.nextUserMovieId++,
            userId: request.session.userId,
            catalogMovieId: null,
            source: "manual",
            customTitle: title,
            customImageUrl: imageUrl,
            personalRating: personalRating || null,
            personalReview: personalReview || "",
            createdAt: new Date().toISOString()
        });
        return response.status(201).json({ message: "Image added successfully." });
    }

    await pool.execute(
        `INSERT INTO user_movies
         (user_id, custom_title, custom_image_url, personal_rating,
          personal_review, source)
         VALUES (?, ?, ?, ?, ?, 'manual')`,
        [
            request.session.userId, title, imageUrl,
            personalRating || null, personalReview || null
        ]
    );
    response.status(201).json({ message: "Image added successfully." });
});

function demoUserMovieView(item) {
    const movie = seedMovies.find(entry => entry.tmdbId === item.catalogMovieId);
    return {
        id: item.id,
        source: item.source,
        title: item.source === "manual" ? item.customTitle : movie?.title,
        imageUrl: item.source === "manual"
            ? item.customImageUrl
            : posterUrl(movie || {}),
        year: movie?.year || null,
        genres: movie?.genres || [],
        voteAverage: movie?.voteAverage || null,
        personalRating: item.personalRating,
        personalReview: item.personalReview || "",
        createdAt: item.createdAt,
        inTop: demo.topMovies.some(top => top.userMovieId === item.id),
        topPosition: demo.topMovies.find(top => top.userMovieId === item.id)?.position || null
    };
}

app.get("/api/movies/mine", requireLogin, async (request, response) => {
    if (demoMode) {
        const items = demo.userMovies
            .filter(item => item.userId === request.session.userId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map(demoUserMovieView);
        return response.json({ items });
    }

    const [rows] = await pool.execute(
        `SELECT
            um.id, um.source, um.custom_title, um.custom_image_url,
            um.personal_rating, um.personal_review, um.created_at,
            cm.title, cm.release_year, cm.genres, cm.vote_average,
            cm.poster_path,
            tm.position_number AS top_position
         FROM user_movies um
         LEFT JOIN catalog_movies cm ON cm.id = um.catalog_movie_id
         LEFT JOIN top_movies tm ON tm.user_movie_id = um.id
         WHERE um.user_id = ?
         ORDER BY um.created_at DESC`,
        [request.session.userId]
    );

    response.json({
        items: rows.map(row => ({
            id: row.id,
            source: row.source,
            title: row.source === "manual" ? row.custom_title : row.title,
            imageUrl: row.source === "manual"
                ? row.custom_image_url
                : posterUrl({ poster_path: row.poster_path }),
            year: row.release_year,
            genres: String(row.genres || "").split(",").map(x => x.trim()).filter(Boolean),
            voteAverage: row.vote_average,
            personalRating: row.personal_rating,
            personalReview: row.personal_review || "",
            createdAt: row.created_at,
            inTop: Boolean(row.top_position),
            topPosition: row.top_position
        }))
    });
});

app.put("/api/movies/:id", requireLogin, async (request, response) => {
    const movieId = Number(request.params.id);
    const rating = request.body.personalRating || null;
    const review = request.body.personalReview || "";

    if (demoMode) {
        const item = demo.userMovies.find(movie =>
            movie.id === movieId && movie.userId === request.session.userId
        );
        if (!item) return response.status(404).json({ message: "Movie not found." });
        item.personalRating = rating;
        item.personalReview = review;
        return response.json({ message: "Movie updated." });
    }

    const [result] = await pool.execute(
        `UPDATE user_movies
         SET personal_rating = ?, personal_review = ?
         WHERE id = ? AND user_id = ?`,
        [rating, review, movieId, request.session.userId]
    );
    if (!result.affectedRows) {
        return response.status(404).json({ message: "Movie not found." });
    }
    response.json({ message: "Movie updated." });
});

app.delete("/api/movies/:id", requireLogin, async (request, response) => {
    const movieId = Number(request.params.id);
    if (demoMode) {
        const before = demo.userMovies.length;
        demo.userMovies = demo.userMovies.filter(movie =>
            !(movie.id === movieId && movie.userId === request.session.userId)
        );
        demo.topMovies = demo.topMovies.filter(item => item.userMovieId !== movieId);
        if (before === demo.userMovies.length) {
            return response.status(404).json({ message: "Movie not found." });
        }
        return response.json({ message: "Movie deleted." });
    }

    const [result] = await pool.execute(
        "DELETE FROM user_movies WHERE id = ? AND user_id = ?",
        [movieId, request.session.userId]
    );
    if (!result.affectedRows) {
        return response.status(404).json({ message: "Movie not found." });
    }
    response.json({ message: "Movie deleted." });
});

app.get("/api/top8", requireLogin, async (request, response) => {
    if (demoMode) {
        const items = demo.topMovies
            .filter(item => item.userId === request.session.userId)
            .sort((a, b) => a.position - b.position)
            .map(item => ({
                position: item.position,
                movie: demoUserMovieView(
                    demo.userMovies.find(movie => movie.id === item.userMovieId)
                )
            }));
        return response.json({ items });
    }

    const [rows] = await pool.execute(
        `SELECT tm.position_number, um.id AS user_movie_id, um.source,
                um.custom_title, um.custom_image_url,
                cm.title, cm.release_year, cm.poster_path
         FROM top_movies tm
         INNER JOIN user_movies um ON um.id = tm.user_movie_id
         LEFT JOIN catalog_movies cm ON cm.id = um.catalog_movie_id
         WHERE tm.user_id = ?
         ORDER BY tm.position_number`,
        [request.session.userId]
    );
    response.json({
        items: rows.map(row => ({
            position: row.position_number,
            movie: {
                id: row.user_movie_id,
                title: row.source === "manual" ? row.custom_title : row.title,
                imageUrl: row.source === "manual"
                    ? row.custom_image_url
                    : posterUrl({ poster_path: row.poster_path }),
                year: row.release_year
            }
        }))
    });
});

app.post("/api/top8", requireLogin, async (request, response) => {
    const userMovieId = Number(request.body.userMovieId);
    const position = Number(request.body.position);
    if (!userMovieId || position < 1 || position > 8) {
        return response.status(400).json({ message: "Choose a movie and position 1 to 8." });
    }

    if (demoMode) {
        const owned = demo.userMovies.some(movie =>
            movie.id === userMovieId && movie.userId === request.session.userId
        );
        if (!owned) return response.status(404).json({ message: "Movie not found." });

        demo.topMovies = demo.topMovies.filter(item =>
            !(item.userId === request.session.userId
              && (item.position === position || item.userMovieId === userMovieId))
        );
        demo.topMovies.push({
            userId: request.session.userId,
            userMovieId,
            position
        });
        return response.json({ message: "Top 8 updated." });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [ownedRows] = await connection.execute(
            "SELECT id FROM user_movies WHERE id = ? AND user_id = ?",
            [userMovieId, request.session.userId]
        );
        if (!ownedRows[0]) {
            await connection.rollback();
            return response.status(404).json({ message: "Movie not found." });
        }

        await connection.execute(
            `DELETE FROM top_movies
             WHERE user_id = ? AND (position_number = ? OR user_movie_id = ?)`,
            [request.session.userId, position, userMovieId]
        );
        await connection.execute(
            `INSERT INTO top_movies (user_id, user_movie_id, position_number)
             VALUES (?, ?, ?)`,
            [request.session.userId, userMovieId, position]
        );
        await connection.commit();
        response.json({ message: "Top 8 updated." });
    } catch (error) {
        await connection.rollback();
        response.status(500).json({ message: "Could not update Top 8." });
    } finally {
        connection.release();
    }
});

app.delete("/api/top8/:userMovieId", requireLogin, async (request, response) => {
    const userMovieId = Number(request.params.userMovieId);
    if (demoMode) {
        demo.topMovies = demo.topMovies.filter(item =>
            !(item.userId === request.session.userId && item.userMovieId === userMovieId)
        );
        return response.json({ message: "Movie removed from Top 8." });
    }

    await pool.execute(
        "DELETE FROM top_movies WHERE user_id = ? AND user_movie_id = ?",
        [request.session.userId, userMovieId]
    );
    response.json({ message: "Movie removed from Top 8." });
});

app.get("/api/comments", requireLogin, async (request, response) => {
    if (demoMode) {
        const items = demo.comments
            .filter(comment => comment.profileUserId === request.session.userId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map(comment => ({
                ...comment,
                author: cleanUser(
                    demo.users.find(user => user.id === comment.authorUserId)
                )
            }));
        return response.json({ items });
    }

    const [rows] = await pool.execute(
        `SELECT pc.id, pc.comment_text, pc.created_at,
                u.id AS author_id, u.username, u.avatar_url
         FROM profile_comments pc
         INNER JOIN users u ON u.id = pc.author_user_id
         WHERE pc.profile_user_id = ?
         ORDER BY pc.created_at DESC`,
        [request.session.userId]
    );
    response.json({
        items: rows.map(row => ({
            id: row.id,
            commentText: row.comment_text,
            createdAt: row.created_at,
            author: {
                id: row.author_id,
                username: row.username,
                avatarUrl: row.avatar_url
            }
        }))
    });
});

app.post("/api/comments", requireLogin, async (request, response) => {
    const commentText = String(request.body.commentText || "").trim();
    if (!commentText || commentText.length > 500) {
        return response.status(400).json({ message: "Comment must contain 1 to 500 characters." });
    }

    if (demoMode) {
        demo.comments.push({
            id: demo.nextCommentId++,
            profileUserId: request.session.userId,
            authorUserId: request.session.userId,
            commentText,
            createdAt: new Date().toISOString()
        });
        return response.status(201).json({ message: "Comment posted." });
    }

    await pool.execute(
        `INSERT INTO profile_comments
         (profile_user_id, author_user_id, comment_text)
         VALUES (?, ?, ?)`,
        [request.session.userId, request.session.userId, commentText]
    );
    response.status(201).json({ message: "Comment posted." });
});


function tmdbHeaders() {
    const token = String(process.env.TMDB_ACCESS_TOKEN || "").trim();

    if (!token) {
        return null;
    }

    return {
        accept: "application/json",
        Authorization: `Bearer ${token}`
    };
}

function normalizeTmdbApiMovie(movie) {
    return {
        id: movie.id,
        tmdbId: movie.id,
        title: movie.title,
        originalTitle: movie.original_title || movie.title,
        overview: movie.overview || "",
        year: movie.release_date
            ? Number(movie.release_date.slice(0, 4))
            : null,
        releaseDate: movie.release_date || "",
        voteAverage: Number(movie.vote_average || 0),
        voteCount: Number(movie.vote_count || 0),
        popularity: Number(movie.popularity || 0),
        posterPath: movie.poster_path || "",
        posterUrl: movie.poster_path
            ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
            : "/assets/no-poster.svg",
        backdropPath: movie.backdrop_path || "",
        genres: []
    };
}

app.get("/api/tmdb/status", (request, response) => {
    response.json({
        configured: Boolean(tmdbHeaders()),
        provider: "TMDB Public API"
    });
});

app.get("/api/tmdb/search", async (request, response) => {
    const headers = tmdbHeaders();
    const query = String(request.query.q || "").trim();

    if (!headers) {
        return response.status(503).json({
            message: "TMDB public API is not configured. Add TMDB_ACCESS_TOKEN to .env."
        });
    }

    if (query.length < 2) {
        return response.status(400).json({
            message: "Enter at least two characters."
        });
    }

    try {
        const url = new URL("https://api.themoviedb.org/3/search/movie");
        url.searchParams.set("query", query);
        url.searchParams.set("include_adult", "false");
        url.searchParams.set("language", "en-US");
        url.searchParams.set("page", "1");

        const tmdbResponse = await fetch(url, { headers });
        const data = await tmdbResponse.json();

        if (!tmdbResponse.ok) {
            return response.status(tmdbResponse.status).json({
                message: data.status_message || "TMDB search failed."
            });
        }

        response.json({
            source: "TMDB Public API",
            items: (data.results || [])
                .filter(movie => movie.poster_path)
                .slice(0, 20)
                .map(normalizeTmdbApiMovie)
        });
    } catch (error) {
        console.error(error);
        response.status(502).json({
            message: "Could not contact the TMDB public API."
        });
    }
});

app.get("/api/tmdb/trending", async (request, response) => {
    const headers = tmdbHeaders();

    if (!headers) {
        return response.status(503).json({
            message: "TMDB public API is not configured. Add TMDB_ACCESS_TOKEN to .env."
        });
    }

    try {
        const url = "https://api.themoviedb.org/3/trending/movie/week?language=en-US";
        const tmdbResponse = await fetch(url, { headers });
        const data = await tmdbResponse.json();

        if (!tmdbResponse.ok) {
            return response.status(tmdbResponse.status).json({
                message: data.status_message || "TMDB trending request failed."
            });
        }

        response.json({
            source: "TMDB Public API",
            items: (data.results || [])
                .filter(movie => movie.poster_path)
                .slice(0, 20)
                .map(normalizeTmdbApiMovie)
        });
    } catch (error) {
        console.error(error);
        response.status(502).json({
            message: "Could not contact the TMDB public API."
        });
    }
});


app.get("/api/users/search", requireLogin, async (request, response) => {
    const query = String(request.query.q || "").trim();
    if (query.length < 1) {
        return response.json({ items: [] });
    }

    if (demoMode) {
        const needle = query.toLowerCase();
        const items = demo.users
            .filter(user => user.username.toLowerCase().includes(needle))
            .slice(0, 20)
            .map(cleanUser);
        return response.json({ items });
    }

    const [rows] = await pool.execute(
        `SELECT id, first_name, last_name, email, username, avatar_url,
                bio, favorite_genres, mood, current_status, created_at
         FROM users
         WHERE username LIKE ?
         ORDER BY username
         LIMIT 20`,
        [`%${query}%`]
    );
    response.json({ items: rows.map(cleanUser) });
});

app.get("/api/users/:username", requireLogin, async (request, response) => {
    const username = String(request.params.username || "").trim();

    if (demoMode) {
        const found = demo.users.find(
            user => user.username.toLowerCase() === username.toLowerCase()
        );
        if (!found) return response.status(404).json({ message: "User not found." });

        const savedMovies = demo.userMovies
            .filter(movie => movie.userId === found.id)
            .map(demoUserMovieView);
        const favorites = demo.topMovies
            .filter(item => item.userId === found.id)
            .sort((a, b) => a.position - b.position)
            .map(item => ({
                position: item.position,
                movie: demoUserMovieView(
                    demo.userMovies.find(movie => movie.id === item.userMovieId)
                )
            }));

        return response.json({
            user: cleanUser(found),
            latestMovies: savedMovies.slice(0, 8),
            top8: favorites
        });
    }

    const [users] = await pool.execute(
        "SELECT * FROM users WHERE username = ? LIMIT 1",
        [username]
    );
    if (!users[0]) return response.status(404).json({ message: "User not found." });
    const profileUser = users[0];

    const [movies] = await pool.execute(
        `SELECT um.id, um.source, um.custom_title, um.custom_image_url,
                cm.title, cm.release_year, cm.poster_path
         FROM user_movies um
         LEFT JOIN catalog_movies cm ON cm.id = um.catalog_movie_id
         WHERE um.user_id = ?
         ORDER BY um.created_at DESC
         LIMIT 8`,
        [profileUser.id]
    );
    const [favorites] = await pool.execute(
        `SELECT tm.position_number, um.id, um.source, um.custom_title,
                um.custom_image_url, cm.title, cm.release_year, cm.poster_path
         FROM top_movies tm
         INNER JOIN user_movies um ON um.id = tm.user_movie_id
         LEFT JOIN catalog_movies cm ON cm.id = um.catalog_movie_id
         WHERE tm.user_id = ?
         ORDER BY tm.position_number`,
        [profileUser.id]
    );

    function publicMovie(row) {
        return {
            id: row.id,
            title: row.source === "manual" ? row.custom_title : row.title,
            imageUrl: row.source === "manual"
                ? row.custom_image_url
                : posterUrl({ poster_path: row.poster_path }),
            year: row.release_year
        };
    }

    response.json({
        user: cleanUser(profileUser),
        latestMovies: movies.map(publicMovie),
        top8: favorites.map(row => ({
            position: row.position_number,
            movie: publicMovie(row)
        }))
    });
});

app.get("/api/movie-comments/:tmdbId", async (request, response) => {
    const tmdbId = Number(request.params.tmdbId);
    if (!tmdbId) return response.status(400).json({ message: "Valid movie ID required." });

    if (demoMode) {
        const items = demo.movieComments
            .filter(comment => comment.movieTmdbId === tmdbId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map(comment => ({
                id: comment.id,
                movieTmdbId: comment.movieTmdbId,
                movieTitle: comment.movieTitle,
                moviePosterUrl: comment.moviePosterUrl,
                commentText: comment.commentText,
                createdAt: comment.createdAt,
                author: cleanUser(demo.users.find(user => user.id === comment.authorUserId))
            }));
        return response.json({ items });
    }

    const [rows] = await pool.execute(
        `SELECT mc.id, mc.movie_tmdb_id, mc.movie_title, mc.movie_poster_url,
                mc.comment_text, mc.created_at,
                u.id AS author_id, u.first_name, u.last_name, u.username, u.avatar_url
         FROM movie_comments mc
         INNER JOIN users u ON u.id = mc.author_user_id
         WHERE mc.movie_tmdb_id = ?
         ORDER BY mc.created_at DESC`,
        [tmdbId]
    );
    response.json({
        items: rows.map(row => ({
            id: row.id,
            movieTmdbId: row.movie_tmdb_id,
            movieTitle: row.movie_title,
            moviePosterUrl: row.movie_poster_url,
            commentText: row.comment_text,
            createdAt: row.created_at,
            author: {
                id: row.author_id,
                firstName: row.first_name,
                lastName: row.last_name,
                username: row.username,
                avatarUrl: row.avatar_url
            }
        }))
    });
});

app.post("/api/movie-comments/:tmdbId", requireLogin, async (request, response) => {
    const tmdbId = Number(request.params.tmdbId);
    const movieTitle = String(request.body.movieTitle || "").trim();
    const moviePosterUrl = String(request.body.moviePosterUrl || "").trim();
    const commentText = String(request.body.commentText || "").trim();

    if (!tmdbId || !movieTitle || !commentText || commentText.length > 1000) {
        return response.status(400).json({
            message: "Movie title and a comment of 1 to 1000 characters are required."
        });
    }

    if (demoMode) {
        demo.movieComments.push({
            id: demo.nextMovieCommentId++,
            movieTmdbId: tmdbId,
            movieTitle,
            moviePosterUrl,
            authorUserId: request.session.userId,
            commentText,
            createdAt: new Date().toISOString()
        });
        return response.status(201).json({ message: "Movie comment posted." });
    }

    await pool.execute(
        `INSERT INTO movie_comments
         (movie_tmdb_id, movie_title, movie_poster_url, author_user_id, comment_text)
         VALUES (?, ?, ?, ?, ?)`,
        [tmdbId, movieTitle, moviePosterUrl || null, request.session.userId, commentText]
    );
    response.status(201).json({ message: "Movie comment posted." });
});

app.get("*", (request, response) => {
    response.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(port, host, () => {
    console.log(`MovieSpace running at http://${host}:${port}`);
    console.log(`Data mode: ${demoMode ? "DEMO" : "MYSQL"}`);
});
