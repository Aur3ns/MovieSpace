const fs = require("fs");
const path = require("path");
const https = require("https");

const root = path.join(__dirname, "..");
const movies = JSON.parse(
    fs.readFileSync(path.join(root, "data", "movies_seed.json"), "utf8")
);
const output = path.join(root, "public", "posters");
fs.mkdirSync(output, { recursive: true });

function download(url, destination) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(destination);

        https.get(url, response => {
            if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
                file.close();
                fs.unlinkSync(destination);
                return download(response.headers.location, destination)
                    .then(resolve)
                    .catch(reject);
            }

            if (response.statusCode !== 200) {
                file.close();
                fs.unlink(destination, () => {});
                return reject(new Error(`HTTP ${response.statusCode}: ${url}`));
            }

            response.pipe(file);
            file.on("finish", () => {
                file.close();
                resolve();
            });
        }).on("error", error => {
            file.close();
            fs.unlink(destination, () => {});
            reject(error);
        });
    });
}

async function main() {
    let completed = 0;
    let failed = 0;

    for (const movie of movies) {
        if (!movie.posterPath) continue;

        const extension = path.extname(movie.posterPath) || ".jpg";
        const destination = path.join(output, `${movie.tmdbId}${extension}`);

        if (fs.existsSync(destination) && fs.statSync(destination).size > 1000) {
            completed += 1;
            continue;
        }

        const url = `https://image.tmdb.org/t/p/w500${movie.posterPath}`;

        try {
            await download(url, destination);
            completed += 1;
            console.log(`[${completed}/${movies.length}] ${movie.title}`);
        } catch (error) {
            failed += 1;
            console.error(`Failed: ${movie.title} - ${error.message}`);
        }
    }

    console.log(`Poster download complete: ${completed} downloaded, ${failed} failed.`);
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
