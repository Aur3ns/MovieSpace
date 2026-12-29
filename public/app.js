const { createApp, ref, reactive, computed, onMounted, nextTick } = Vue;
const { createVuetify } = Vuetify;

const api = async (url, options = {}) => {
    const response = await fetch(url, {
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        },
        ...options
    });

    let data = {};
    try {
        data = await response.json();
    } catch (error) {
        data = { message: "Unexpected server response." };
    }

    if (!response.ok) {
        throw new Error(data.message || "Request failed.");
    }

    return data;
};

const App = {
    setup() {
        const page = ref(location.hash.replace("#/", "") || "about");
        const user = ref(null);
        const message = ref("");
        const messageType = ref("success");
        const busy = ref(false);
        const catalog = ref([]);
        const galleryPage = ref(1);
        const galleryHasMore = ref(true);
        const gallerySearch = ref("");
        const myMovies = ref([]);
        const top8 = ref([]);
        const comments = ref([]);
        const randomMovies = ref([]);
        const selectedMovie = ref(null);
        const editMovie = ref(null);
        const sentinel = ref(null);
        const tmdbQuery = ref("");
        const tmdbResults = ref([]);
        const tmdbConfigured = ref(false);
        const tmdbLoading = ref(false);
        const movieComments = ref([]);
        const movieCommentText = ref("");
        const userSearch = ref("");
        const userResults = ref([]);
        const viewedUser = ref(null);

        const musicTracks = [
            { title: "MovieSpace Theme", subtitle: "Original retro profile mix", kind: "myspace" },
        ];
        const currentTrackIndex = ref(0);
        const musicPlaying = ref(false);
        const musicProgress = ref(0);
        const snowmanVisible = ref(false);
        let audioContext = null;
        let activeOscillators = [];
        let musicTimer = null;
        let snowmanTimer = null;

        const loginForm = reactive({
            username: "chadi",
            password: "MovieSpace1!"
        });

        const registerForm = reactive({
            firstName: "",
            lastName: "",
            email: "",
            username: "",
            password: "",
            confirmPassword: "",
            avatarUrl: "",
            bio: "",
            favoriteGenres: ""
        });

        const profileForm = reactive({
            firstName: "",
            lastName: "",
            email: "",
            avatarUrl: "",
            bio: "",
            favoriteGenres: "",
            mood: "",
            currentStatus: ""
        });

        const manualMovieForm = reactive({
            title: "",
            imageUrl: "",
            personalRating: "",
            personalReview: ""
        });

        const commentText = ref("");

        const loggedIn = computed(() => Boolean(user.value));
        const protectedPages = new Set([
            "home", "browse", "add", "my-movies", "top8", "profile", "find-users", "user-profile"
        ]);

        const navItems = computed(() => {
            if (!loggedIn.value) {
                return [
                    ["about", "About"],
                    ["browse-public", "Browse Movies"],
                    ["login", "Login"],
                    ["register", "Register"]
                ];
            }

            return [
                ["home", "Home"],
                ["browse", "Browse Movies"],
                ["add", "Add Movie / Image"],
                ["my-movies", "My Movies"],
                ["top8", "Top 8"],
                ["find-users", "Find Users"],
                ["profile", "Edit Profile"]
            ];
        });

        const profileAvatar = computed(() =>
            user.value?.avatarUrl ||
            "https://images.unsplash.com/photo-1511367461989-f85a21fda167?auto=format&fit=crop&w=500&q=80"
        );

        function showMessage(text, type = "success") {
            message.value = text;
            messageType.value = type;
            window.scrollTo({ top: 0, behavior: "smooth" });
        }

        function clearMessage() {
            message.value = "";
        }

        function go(target) {
            if (protectedPages.has(target) && !loggedIn.value) {
                target = "login";
                showMessage("Please log in to access that page.", "error");
            }
            location.hash = `#/${target}`;
        }

        async function routeChanged() {
            const target = location.hash.replace("#/", "") || "about";
            if (protectedPages.has(target) && !loggedIn.value) {
                page.value = "login";
                location.hash = "#/login";
                return;
            }

            page.value = target;
            clearMessage();

            if (target === "home") {
                await loadHome();
            } else if (target === "browse" || target === "browse-public") {
                await resetGallery();
            } else if (target === "my-movies") {
                await loadMyMovies();
            } else if (target === "top8") {
                await Promise.all([loadMyMovies(), loadTop8()]);
            } else if (target === "profile") {
                fillProfileForm();
            } else if (target === "find-users") {
                userResults.value = [];
            }
        }

        async function checkSession() {
            try {
                const result = await api("/api/auth/me");
                user.value = result.user;
                if (user.value) {
                    fillProfileForm();
                }
            } catch (error) {
                user.value = null;
            }
        }

        async function login() {
            busy.value = true;
            clearMessage();
            try {
                const result = await api("/api/auth/login", {
                    method: "POST",
                    body: JSON.stringify(loginForm)
                });
                user.value = result.user;
                fillProfileForm();
                showMessage(result.message);
                go("home");
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                busy.value = false;
            }
        }

        async function register() {
            busy.value = true;
            clearMessage();
            try {
                const result = await api("/api/auth/register", {
                    method: "POST",
                    body: JSON.stringify(registerForm)
                });
                user.value = result.user;
                fillProfileForm();
                showMessage(result.message);
                go("home");
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                busy.value = false;
            }
        }

        async function logout() {
            await api("/api/auth/logout", { method: "POST" });
            user.value = null;
            catalog.value = [];
            myMovies.value = [];
            top8.value = [];
            showMessage("You are now logged out.");
            go("about");
        }

        function fillProfileForm() {
            if (!user.value) return;
            Object.assign(profileForm, {
                firstName: user.value.firstName || "",
                lastName: user.value.lastName || "",
                email: user.value.email || "",
                avatarUrl: user.value.avatarUrl || "",
                bio: user.value.bio || "",
                favoriteGenres: user.value.favoriteGenres || "",
                mood: user.value.mood || "",
                currentStatus: user.value.currentStatus || ""
            });
        }

        async function updateProfile() {
            busy.value = true;
            try {
                const result = await api("/api/profile", {
                    method: "PUT",
                    body: JSON.stringify(profileForm)
                });
                user.value = result.user;
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                busy.value = false;
            }
        }

        async function deleteAccount() {
            if (!confirm("Delete your MovieSpace account permanently?")) return;
            try {
                const result = await api("/api/profile", { method: "DELETE" });
                user.value = null;
                showMessage(result.message);
                go("about");
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function loadHome() {
            if (!loggedIn.value) return;
            busy.value = true;
            try {
                await Promise.all([
                    loadMyMovies(),
                    loadTop8(),
                    loadComments(),
                    loadRandomMovies()
                ]);
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                busy.value = false;
            }
        }

        async function loadRandomMovies() {
            const result = await api("/api/catalog/random?limit=5");
            randomMovies.value = result.items;
        }

        async function resetGallery() {
            catalog.value = [];
            galleryPage.value = 1;
            galleryHasMore.value = true;
            await loadMoreMovies();
            await nextTick();
            installObserver();
        }

        async function loadMoreMovies() {
            if (busy.value || !galleryHasMore.value) return;
            busy.value = true;
            try {
                const query = new URLSearchParams({
                    page: galleryPage.value,
                    limit: 12,
                    search: gallerySearch.value.trim()
                });
                const result = await api(`/api/catalog?${query}`);
                catalog.value.push(...result.items);
                galleryHasMore.value = result.hasMore;
                galleryPage.value += 1;
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                busy.value = false;
            }
        }

        function installObserver() {
            if (!sentinel.value) return;
            const observer = new IntersectionObserver(entries => {
                if (entries[0].isIntersecting) {
                    loadMoreMovies();
                }
            }, { rootMargin: "300px" });
            observer.observe(sentinel.value);
        }

        async function searchCatalog() {
            await resetGallery();
        }

        async function runGlobalMovieSearch() {
            const target = loggedIn.value ? "browse" : "browse-public";

            /*
             * When the user is already on the catalogue page, reload it directly.
             * Otherwise, only change the route: routeChanged() will load the
             * catalogue once. This prevents two simultaneous resetGallery() calls.
             */
            if (page.value === target) {
                await searchCatalog();
                return;
            }

            go(target);
        }

        async function runGlobalMovieSearchOnKey(event) {
            if (event.key !== "Enter") {
                return;
            }

            event.preventDefault();
            await runGlobalMovieSearch();
        }

        async function saveCatalogMovie(movie) {
            if (!loggedIn.value) {
                showMessage("Log in to save movies.", "error");
                go("login");
                return;
            }
            try {
                const result = await api("/api/movies/save-catalog", {
                    method: "POST",
                    body: JSON.stringify({ catalogMovieId: movie.tmdbId })
                });
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function saveTmdbMovie(movie) {
            if (!loggedIn.value) {
                showMessage("Log in to save a live TMDB movie.", "error");
                go("login");
                return;
            }

            try {
                const result = await api("/api/movies/manual", {
                    method: "POST",
                    body: JSON.stringify({
                        title: movie.title,
                        imageUrl: movie.posterUrl,
                        personalRating: "",
                        personalReview:
                            `Imported from the TMDB Public API. TMDB ID: ${movie.tmdbId}`
                    })
                });
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function addManualMovie() {
            busy.value = true;
            try {
                const result = await api("/api/movies/manual", {
                    method: "POST",
                    body: JSON.stringify(manualMovieForm)
                });
                Object.assign(manualMovieForm, {
                    title: "",
                    imageUrl: "",
                    personalRating: "",
                    personalReview: ""
                });
                showMessage(result.message);
                go("my-movies");
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                busy.value = false;
            }
        }

        async function loadMyMovies() {
            if (!loggedIn.value) return;
            const result = await api("/api/movies/mine");
            myMovies.value = result.items;
        }

        function openEditMovie(movie) {
            editMovie.value = {
                ...movie,
                personalRating: movie.personalRating || "",
                personalReview: movie.personalReview || ""
            };
        }

        async function updateMovie() {
            try {
                const result = await api(`/api/movies/${editMovie.value.id}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        personalRating: editMovie.value.personalRating,
                        personalReview: editMovie.value.personalReview
                    })
                });
                editMovie.value = null;
                await loadMyMovies();
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function deleteMovie(movie) {
            if (!confirm(`Delete "${movie.title}" from My Movies?`)) return;
            try {
                const result = await api(`/api/movies/${movie.id}`, {
                    method: "DELETE"
                });
                await Promise.all([loadMyMovies(), loadTop8()]);
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function loadTop8() {
            if (!loggedIn.value) return;
            const result = await api("/api/top8");
            top8.value = result.items;
        }

        async function setTop8(movie, position) {
            try {
                const result = await api("/api/top8", {
                    method: "POST",
                    body: JSON.stringify({
                        userMovieId: movie.id,
                        position: Number(position)
                    })
                });
                await Promise.all([loadTop8(), loadMyMovies()]);
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function removeTop8(movie) {
            try {
                const result = await api(`/api/top8/${movie.id}`, {
                    method: "DELETE"
                });
                await Promise.all([loadTop8(), loadMyMovies()]);
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function loadComments() {
            if (!loggedIn.value) return;
            const result = await api("/api/comments");
            comments.value = result.items;
        }

        async function postComment() {
            try {
                const result = await api("/api/comments", {
                    method: "POST",
                    body: JSON.stringify({ commentText: commentText.value })
                });
                commentText.value = "";
                await loadComments();
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function checkTmdbStatus() {
            try {
                const result = await api("/api/tmdb/status");
                tmdbConfigured.value = result.configured;
            } catch (error) {
                tmdbConfigured.value = false;
            }
        }

        async function searchTmdb() {
            if (tmdbQuery.value.trim().length < 2) {
                showMessage("Enter at least two characters for the live TMDB search.", "error");
                return;
            }

            tmdbLoading.value = true;
            try {
                const result = await api(
                    `/api/tmdb/search?q=${encodeURIComponent(tmdbQuery.value.trim())}`
                );
                tmdbResults.value = result.items;
                showMessage(`Live TMDB API returned ${result.items.length} movies.`);
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                tmdbLoading.value = false;
            }
        }

        async function loadTrendingTmdb() {
            tmdbLoading.value = true;
            try {
                const result = await api("/api/tmdb/trending");
                tmdbResults.value = result.items;
                showMessage("Weekly trending movies loaded from the TMDB Public API.");
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                tmdbLoading.value = false;
            }
        }

        async function openMovie(movie) {
            selectedMovie.value = movie;
            movieCommentText.value = "";
            movieComments.value = [];
            const tmdbId = Number(movie.tmdbId || movie.id);
            if (!tmdbId) return;
            try {
                const result = await api(`/api/movie-comments/${tmdbId}`);
                movieComments.value = result.items;
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function postMovieComment() {
            if (!loggedIn.value) {
                showMessage("Please log in to comment on a movie.", "error");
                go("login");
                return;
            }
            const movie = selectedMovie.value;
            const tmdbId = Number(movie?.tmdbId || movie?.id);
            if (!tmdbId) {
                showMessage("This movie cannot receive catalogue comments.", "error");
                return;
            }
            try {
                const result = await api(`/api/movie-comments/${tmdbId}`, {
                    method: "POST",
                    body: JSON.stringify({
                        movieTitle: movie.title,
                        moviePosterUrl: movie.posterUrl || movie.imageUrl || "",
                        commentText: movieCommentText.value
                    })
                });
                movieCommentText.value = "";
                const refreshed = await api(`/api/movie-comments/${tmdbId}`);
                movieComments.value = refreshed.items;
                showMessage(result.message);
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function searchUsers() {
            const query = userSearch.value.trim();
            if (!query) {
                userResults.value = [];
                return;
            }
            try {
                const result = await api(`/api/users/search?q=${encodeURIComponent(query)}`);
                userResults.value = result.items;
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        async function viewUserProfile(username) {
            try {
                const result = await api(`/api/users/${encodeURIComponent(username)}`);
                viewedUser.value = result;
                go("user-profile");
            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        function stopSynthNodes() {
            activeOscillators.forEach(node => {
                try { node.stop(); } catch (error) {}
                try { node.disconnect(); } catch (error) {}
            });
            activeOscillators = [];
            if (musicTimer) {
                clearInterval(musicTimer);
                musicTimer = null;
            }
        }

        function scheduleTone(frequency, start, duration, type = "square", volume = 0.045) {
            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();
            oscillator.type = type;
            oscillator.frequency.setValueAtTime(frequency, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
            oscillator.connect(gain);
            gain.connect(audioContext.destination);
            oscillator.start(start);
            oscillator.stop(start + duration + 0.03);
            activeOscillators.push(oscillator);
        }

        function showSnowmanAssistant() {
            snowmanVisible.value = true;
            if (snowmanTimer) clearTimeout(snowmanTimer);
            snowmanTimer = setTimeout(() => {
                snowmanVisible.value = false;
            }, 5200);
        }

        async function playMusic(trackIndex = currentTrackIndex.value) {
            stopSynthNodes();

            const safeIndex = Number.isInteger(Number(trackIndex))
                ? Number(trackIndex)
                : currentTrackIndex.value;
            currentTrackIndex.value = Math.max(0, Math.min(musicTracks.length - 1, safeIndex));
            await nextTick();

            if (!audioContext) {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioContext.state === "suspended") await audioContext.resume();

            const track = musicTracks[currentTrackIndex.value];
            const now = audioContext.currentTime + 0.06;
            const beat = track.kind === "snowman" ? 0.29 : 0.24;

            // Two deliberately different original browser-synth melodies.
            const retroNotes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63, 293.66, 349.23, 440.00, 587.33, 440.00, 349.23];
            const notes = retroNotes;

            notes.forEach((frequency, index) => {
                const start = now + index * beat;
                scheduleTone(frequency, start, beat * 0.82, index % 3 === 0 ? "square" : "triangle");
                if (index % 2 === 0) {
                    scheduleTone(frequency / 2, start, beat * 0.72, "sine", 0.025);
                }
            });

            musicPlaying.value = true;
            musicProgress.value = 0;
            const durationMs = notes.length * beat * 1000;
            const started = Date.now();
            musicTimer = setInterval(() => {
                musicProgress.value = Math.min(100, ((Date.now() - started) / durationMs) * 100);
                if (musicProgress.value >= 100) {
                    clearInterval(musicTimer);
                    musicTimer = null;
                    musicPlaying.value = false;
                    musicProgress.value = 100;
                }
            }, 80);

            if (track.kind === "snowman") showSnowmanAssistant();
        }

        function stopMusic() {
            stopSynthNodes();
            musicPlaying.value = false;
            musicProgress.value = 0;
        }

        function changeTrack(direction) {
            stopMusic();
            currentTrackIndex.value = (
                currentTrackIndex.value + direction + musicTracks.length
            ) % musicTracks.length;
            return currentTrackIndex.value;
        }

        async function selectTrack(index) {
            stopMusic();
            currentTrackIndex.value = Number(index);
            await nextTick();
            await playMusic(currentTrackIndex.value);
        }

        async function nextTrack() {
            const index = changeTrack(1);
            await playMusic(index);
        }

        async function previousTrack() {
            const index = changeTrack(-1);
            await playMusic(index);
        }

        function formatDate(value) {
            if (!value) return "";
            return new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric"
            }).format(new Date(value));
        }

        function movieYear(movie) {
            return movie.year || "";
        }

        window.addEventListener("hashchange", routeChanged);

        onMounted(async () => {
            await checkSession();
            await checkTmdbStatus();
            await routeChanged();
        });

        return {
            page, user, message, messageType, busy, catalog, galleryHasMore,
            gallerySearch, myMovies, top8, comments, randomMovies, selectedMovie,
            editMovie, sentinel, loginForm, registerForm, profileForm,
            manualMovieForm, commentText, loggedIn, navItems, profileAvatar,
            go, login, register, logout, updateProfile, deleteAccount,
            searchCatalog, runGlobalMovieSearch, runGlobalMovieSearchOnKey,
            loadMoreMovies, saveCatalogMovie, addManualMovie,
            openEditMovie, updateMovie, deleteMovie, setTop8, removeTop8,
            postComment, formatDate, movieYear,
            tmdbQuery, tmdbResults, tmdbConfigured, tmdbLoading,
            searchTmdb, loadTrendingTmdb, saveTmdbMovie,
            movieComments, movieCommentText, openMovie, postMovieComment,
            userSearch, userResults, viewedUser, searchUsers, viewUserProfile,
            musicTracks, currentTrackIndex, musicPlaying, musicProgress, snowmanVisible,
            playMusic, stopMusic, nextTrack, previousTrack
        };
    },

    template: `
    <div class="site-shell">
        <div class="account-strip">
            <span v-if="loggedIn">Hello, <strong>{{ user.username }}</strong>!</span>
            <span v-else>Welcome to MovieSpace!</span>
            <span class="account-links">
                <a href="#" @click.prevent="go(loggedIn ? 'home' : 'about')">Home</a> |
                <a href="#" @click.prevent="go(loggedIn ? 'profile' : 'login')">My Account</a> |
                <a v-if="loggedIn" href="#" @click.prevent="logout">Sign Out</a>
                <a v-else href="#" @click.prevent="go('login')">Sign In</a>
            </span>
        </div>

        <header class="site-header">
            <div class="header-row">
                <img
                    src="/assets/moviespace-logo.png"
                    class="brand-image"
                    alt="MovieSpace - a production of ESIEA x University of Michigan"
                >

                <div class="header-search">
                    <label for="global-search">Search Movies:</label>
                    <div class="search-line">
                        <input
                            id="global-search"
                            v-model="gallerySearch"
                            class="retro-input"
                            placeholder="Casablanca, sci-fi..."
                            @keydown="runGlobalMovieSearchOnKey"
                        >
                        <button
                            class="retro-button"
                            @click="runGlobalMovieSearch"
                        >
                            Search
                        </button>
                    </div>
                </div>
            </div>
        </header>

        <nav class="site-nav">
            <a
                v-for="item in navItems"
                :key="item[0]"
                href="#"
                :class="{ active: page === item[0] }"
                @click.prevent="go(item[0])"
            >
                {{ item[1] }}
            </a>

            <a
                v-if="loggedIn"
                href="#"
                @click.prevent="logout"
            >
                Logout
            </a>
        </nav>

        <main class="main-area">
            <div
                v-if="message"
                class="alert-box"
                :class="messageType"
            >
                {{ message }}
            </div>

            <section v-if="page === 'about'">
                <div class="retro-panel">
                    <div class="panel-title">About MovieSpace</div>
                    <div class="panel-body about-hero">
                        <img src="/assets/moviespace-logo.png" alt="MovieSpace logo">
                        <div>
                            <h1>Welcome to MovieSpace!</h1>
                            <p>
                                MovieSpace is a nostalgic social movie website inspired by
                                the personal profiles and community pages of the mid-2000s.
                            </p>
                            <p>
                                Create your profile, browse a local TMDB movie catalogue,
                                save posters, write personal reviews and build your own
                                Top 8 Movies.
                            </p>
                            <p>
                                The website uses Vue 3, Vuetify, Node.js, Express and MySQL.
                                Movie information comes from a curated Kaggle/TMDB dataset.
                            </p>
                            <button class="retro-button primary" @click="go('register')">
                                Join MovieSpace
                            </button>
                            <button class="retro-button" @click="go('browse-public')">
                                Browse Movies
                            </button>
                        </div>
                    </div>
                </div>

                <div class="retro-panel">
                    <div class="panel-title">MovieSpace Campus Connection</div>
                    <div class="panel-body">
                        <p>MovieSpace is an ESIEA × University of Michigan–Dearborn educational project.</p>
                        <iframe
                            title="University of Michigan-Dearborn map"
                            src="https://www.google.com/maps?q=University%20of%20Michigan-Dearborn&output=embed"
                            width="100%"
                            height="300"
                            style="border:1px solid #6699cc"
                            loading="lazy"
                            referrerpolicy="no-referrer-when-downgrade"
                        ></iframe>
                    </div>
                </div>

                <div class="retro-panel">
                    <div class="panel-title orange">What can you do here?</div>
                    <div class="panel-body">
                        <div class="detail-grid">
                            <dt>Profiles:</dt>
                            <dd>Avatar, biography, mood, status and favorite genres.</dd>
                            <dt>Movies:</dt>
                            <dd>Search, save and manage movie posters from the backend.</dd>
                            <dt>Top 8:</dt>
                            <dd>Choose the eight movies that define your personality.</dd>
                            <dt>Gallery:</dt>
                            <dd>Discover movies through a responsive infinite-scroll page.</dd>
                        </div>
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'login'" class="auth-wrap">
                <div class="retro-panel">
                    <div class="panel-title">MovieSpace Member Login</div>
                    <form @submit.prevent="login">
                        <table class="form-table">
                            <tr>
                                <th>Username <span class="required">*</span></th>
                                <td>
                                    <input v-model="loginForm.username" class="retro-input" required>
                                </td>
                            </tr>
                            <tr>
                                <th>Password <span class="required">*</span></th>
                                <td>
                                    <input
                                        v-model="loginForm.password"
                                        type="password"
                                        class="retro-input"
                                        required
                                    >
                                    <div class="form-note">Passwords are case-sensitive.</div>
                                </td>
                            </tr>
                        </table>
                        <div class="form-actions">
                            <button class="retro-button primary" :disabled="busy">
                                Login
                            </button>
                            <button
                                type="button"
                                class="retro-button"
                                @click="go('register')"
                            >
                                Sign Up
                            </button>
                        </div>
                    </form>
                    <div class="panel-body">
                        <strong>Demo account:</strong>
                        chadi / MovieSpace1!
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'register'" class="auth-wrap">
                <div class="retro-panel">
                    <div class="panel-title">Join MovieSpace</div>
                    <form @submit.prevent="register">
                        <table class="form-table">
                            <tr>
                                <th>First Name <span class="required">*</span></th>
                                <td><input v-model="registerForm.firstName" class="retro-input" required></td>
                            </tr>
                            <tr>
                                <th>Last Name <span class="required">*</span></th>
                                <td><input v-model="registerForm.lastName" class="retro-input" required></td>
                            </tr>
                            <tr>
                                <th>Email <span class="required">*</span></th>
                                <td><input v-model="registerForm.email" type="email" class="retro-input" required></td>
                            </tr>
                            <tr>
                                <th>Username <span class="required">*</span></th>
                                <td>
                                    <input v-model="registerForm.username" class="retro-input" required>
                                    <div class="form-note">3–20 letters, numbers or underscores. Must be unique.</div>
                                </td>
                            </tr>
                            <tr>
                                <th>Password <span class="required">*</span></th>
                                <td>
                                    <input v-model="registerForm.password" type="password" class="retro-input" required>
                                    <div class="form-note">
                                        Minimum 8 characters with upper/lowercase, number and symbol.
                                    </div>
                                </td>
                            </tr>
                            <tr>
                                <th>Confirm Password <span class="required">*</span></th>
                                <td><input v-model="registerForm.confirmPassword" type="password" class="retro-input" required></td>
                            </tr>
                            <tr>
                                <th>Avatar URL</th>
                                <td><input v-model="registerForm.avatarUrl" type="url" class="retro-input"></td>
                            </tr>
                            <tr>
                                <th>About Me</th>
                                <td><textarea v-model="registerForm.bio" rows="4" class="retro-input"></textarea></td>
                            </tr>
                            <tr>
                                <th>Favorite Genres</th>
                                <td><input v-model="registerForm.favoriteGenres" class="retro-input" placeholder="Sci-Fi, Animation, Classics"></td>
                            </tr>
                        </table>
                        <div class="form-actions">
                            <button class="retro-button primary" :disabled="busy">
                                Create My Account
                            </button>
                        </div>
                    </form>
                </div>
            </section>

            <section v-else-if="page === 'home'" class="three-column">
                <aside class="left-column">
                    <div class="retro-panel myspace-profile-card">
                        <div class="panel-title">{{ user.firstName }}'s MovieSpace</div>
                        <div class="panel-body">
                            <h2 class="profile-name">{{ user.firstName }} {{ user.lastName }}</h2>
                            <div class="profile-quote">“{{ user.currentStatus || 'Living one movie at a time.' }}”</div>
                            <div class="profile-photo-row">
                                <img :src="profileAvatar" class="profile-avatar" alt="Profile avatar">
                                <div class="profile-facts">
                                    <strong>{{ user.username }}</strong>
                                    <span>Movie fan</span>
                                    <span>Here for Movies & Friends</span>
                                    <span>MovieSpace Network</span>
                                </div>
                            </div>
                            <div class="online">● Online Now!</div>
                            <div class="profile-meta">
                                <div><strong>Last Login:</strong> Today</div>
                                <div><strong>Profile Views:</strong> {{ 1200 + Number(user.id || 1) * 137 }}</div>
                                <div><strong>View My:</strong>
                                    <a href="#" @click.prevent="go('my-movies')">Pics</a> |
                                    <a href="#" @click.prevent="go('top8')">Top 8</a>
                                </div>
                            </div>
                        </div>
                    </div>


                    <div class="retro-panel">
                        <div class="panel-title">{{ user.firstName }}'s Details</div>
                        <div class="panel-body">
                            <dl class="detail-grid">
                                <dt>Status:</dt><dd>Movie Fan</dd>
                                <dt>Here for:</dt><dd>Movies & Friends</dd>
                                <dt>Mood:</dt><dd>{{ user.mood || 'Cinematic' }}</dd>
                                <dt>Genres:</dt><dd>{{ user.favoriteGenres || 'Not listed' }}</dd>
                                <dt>Member Since:</dt><dd>{{ formatDate(user.createdAt) }}</dd>
                            </dl>
                        </div>
                    </div>
                </aside>

                <div class="center-column">
                    <div class="network-banner">
                        <strong>{{ user.firstName }}</strong> is in your
                        <strong style="color:#003399">extended movie network</strong>
                    </div>

                    <div class="retro-panel">
                        <div class="panel-title">
                            {{ user.firstName }}'s Latest Movie Picks
                            <a href="#" style="color:#fff" @click.prevent="go('my-movies')">View All</a>
                        </div>
                        <div class="panel-body">
                            <div v-if="myMovies.length" class="movie-strip">
                                <div
                                    v-for="movie in myMovies.slice(0, 5)"
                                    :key="movie.id"
                                    class="movie-tile"
                                >
                                    <img :src="movie.imageUrl" :alt="movie.title">
                                    <strong>{{ movie.title }}</strong>
                                    <span>{{ movie.year || '' }}</span>
                                </div>
                            </div>
                            <div v-else class="empty-state">
                                No movies yet. <a href="#" @click.prevent="go('browse')">Browse the catalogue</a>.
                            </div>
                        </div>
                    </div>

                    <div class="retro-panel blurbs-panel">
                        <div class="panel-title orange">{{ user.firstName }}'s Blurbs</div>
                        <div class="panel-body">
                            <h3>About Me:</h3>
                            <p>{{ user.bio || 'Movie fan, collector of unforgettable scenes, and proud member of the old internet.' }}</p>
                            <h3>Who I'd Like to Meet:</h3>
                            <p>Movie lovers, filmmakers, soundtrack fans, and people who still miss personal profile pages.</p>
                            <h3>Favorite Movies & Genres:</h3>
                            <p>{{ user.favoriteGenres || 'Sci-Fi, Animation, Classics and cult movies.' }}</p>
                        </div>
                    </div>

                    <div class="retro-panel">
                        <div class="panel-title orange">
                            {{ user.firstName }}'s Movie Space
                            <a href="#" style="color:#fff" @click.prevent="go('top8')">[ Edit Top 8 ]</a>
                        </div>
                        <div class="panel-body">
                            <p class="myspace-count"><strong>{{ user.firstName }} has {{ top8.length }} movies in their Top 8.</strong></p>
                            <div v-if="top8.length" class="top8-grid">
                                <div v-for="item in top8" :key="item.position" class="top8-row">
                                    <a href="#" class="top8-image-link">
                                        <img :src="item.movie.imageUrl" :alt="item.movie.title">
                                    </a>
                                    <a href="#" class="top8-title">{{ item.movie.title }}</a>
                                    <small>#{{ item.position }}</small>
                                </div>
                            </div>
                            <div v-else class="empty-state">Your Top 8 is empty.</div>
                        </div>
                    </div>

                    <div class="retro-panel">
                        <div class="panel-title orange">{{ user.firstName }}'s Friend Space Comments</div>
                        <div class="panel-body">
                            <p class="myspace-count"><strong>{{ user.firstName }}'s Friend Space has {{ comments.length }} comments.</strong></p>
                            <div class="friend-comments">
                                <div v-for="comment in comments" :key="comment.id" class="friend-comment-row">
                                    <div class="friend-comment-user">
                                        <img :src="comment.author?.avatarUrl || '/assets/no-avatar.svg'" alt="Comment author avatar">
                                        <a href="#">{{ comment.author?.username || user.username }}</a>
                                    </div>
                                    <div class="friend-comment-message">
                                        <div class="comment-date">{{ formatDate(comment.createdAt) }}</div>
                                        <p>{{ comment.commentText }}</p>
                                    </div>
                                </div>
                            </div>

                            <div style="margin-top:10px">
                                <textarea
                                    v-model="commentText"
                                    class="retro-input"
                                    rows="2"
                                    placeholder="Post a comment..."
                                ></textarea>
                                <button class="retro-button" @click="postComment">Post Comment</button>
                            </div>
                        </div>
                    </div>
                </div>

                <aside class="right-column">
                    <div class="retro-panel">
                        <div class="panel-title">My Current Status</div>
                        <div class="panel-body">
                            <p><strong>Mood:</strong> {{ user.mood || 'Cinematic' }}</p>
                            <p class="status-text"><strong>Status:</strong> {{ user.currentStatus }}</p>
                            <a href="#" @click.prevent="go('profile')">[ Edit Status ]</a>
                        </div>
                    </div>

                    <div class="retro-panel music-player">
                        <div class="panel-title">MovieSpace Music Player</div>
                        <div class="panel-body">
                            <div class="player-screen">
                                <strong>Now Playing:</strong>
                                <span>{{ musicTracks[currentTrackIndex].title }}</span>
                                <small>{{ musicTracks[currentTrackIndex].subtitle }}</small>
                            </div>
                            <div class="player-progress" aria-label="Track progress">
                                <span :style="{ width: musicProgress + '%' }"></span>
                            </div>
                            <div class="player-controls">
                                <button class="small-button" title="Previous" @click="previousTrack">◀◀</button>
                                <button class="small-button" title="Play" @click="playMusic">▶</button>
                                <button class="small-button" title="Stop" @click="stopMusic">■</button>
                                <button class="small-button" title="Next" @click="nextTrack">▶▶</button>
                            </div>
                            <ol class="player-playlist">
                                <li
                                    v-for="(track, index) in musicTracks"
                                    :key="track.title"
                                    :class="{ active: index === currentTrackIndex }"
                                >
                                    <a href="#" @click.prevent="selectTrack(index)">
                                        {{ index + 1 }}. {{ track.title }}
                                    </a>
                                </li>
                            </ol>
                        </div>
                    </div>

                    <div class="retro-panel">
                        <div class="panel-title">Cool Random Movies</div>
                        <div class="panel-body">
                            <div
                                v-for="movie in randomMovies.slice(0, 3)"
                                :key="movie.tmdbId"
                                class="movie-list-row"
                            >
                                <img :src="movie.posterUrl" :alt="movie.title">
                                <div>
                                    <a href="#" @click.prevent="selectedMovie = movie">
                                        <strong>{{ movie.title }}</strong>
                                    </a>
                                    <div>{{ movie.year }}</div>
                                    <div>★ {{ movie.voteAverage }}/10</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </aside>
            </section>

            <section v-else-if="page === 'browse' || page === 'browse-public'">
                <div class="retro-panel">
                    <div class="panel-title orange">
                        Live TMDB Public API Search
                    </div>
                    <div class="panel-body">
                        <p>
                            This section contacts the external TMDB Public API through
                            the MovieSpace Node.js backend. The API token remains private
                            in the server's <code>.env</code> file.
                        </p>

                        <div v-if="!tmdbConfigured" class="alert-box error">
                            TMDB API is not configured yet. Add
                            <code>TMDB_ACCESS_TOKEN</code> to <code>.env</code>.
                            The local Kaggle catalogue below still works.
                        </div>

                        <div class="gallery-toolbar">
                            <input
                                v-model="tmdbQuery"
                                class="retro-input"
                                placeholder="Live API search: Blade Runner..."
                                @keyup.enter="searchTmdb"
                            >
                            <button
                                class="retro-button primary"
                                :disabled="!tmdbConfigured || tmdbLoading"
                                @click="searchTmdb"
                            >
                                Search TMDB Live
                            </button>
                            <button
                                class="retro-button"
                                :disabled="!tmdbConfigured || tmdbLoading"
                                @click="loadTrendingTmdb"
                            >
                                Weekly Trending
                            </button>
                        </div>

                        <div v-if="tmdbResults.length" class="gallery-grid">
                            <article
                                v-for="movie in tmdbResults"
                                :key="'tmdb-' + movie.tmdbId"
                                class="gallery-card"
                            >
                                <img :src="movie.posterUrl" :alt="movie.title">
                                <div class="gallery-card-body">
                                    <h3>{{ movie.title }}</h3>
                                    <div>{{ movie.year || 'Unknown year' }}</div>
                                    <div>★ {{ movie.voteAverage }}/10</div>
                                    <div class="gallery-actions">
                                        <button
                                            class="small-button"
                                            @click="openMovie(movie)"
                                        >
                                            View
                                        </button>
                                        <button
                                            class="small-button"
                                            @click="saveTmdbMovie(movie)"
                                        >
                                            Save
                                        </button>
                                    </div>
                                </div>
                            </article>
                        </div>
                    </div>
                </div>

                <div class="retro-panel">
                    <div class="panel-title">Browse MovieSpace Movies</div>
                    <div class="panel-body">
                        <div class="gallery-toolbar">
                            <input
                                v-model="gallerySearch"
                                class="retro-input"
                                placeholder="Search title, overview or genre"
                                @keyup.enter="searchCatalog"
                            >
                            <button class="retro-button primary" @click="searchCatalog">
                                Search
                            </button>
                        </div>

                        <div class="gallery-grid">
                            <article
                                v-for="movie in catalog"
                                :key="movie.tmdbId"
                                class="gallery-card"
                            >
                                <img :src="movie.posterUrl" :alt="movie.title">
                                <div class="gallery-card-body">
                                    <h3>{{ movie.title }}</h3>
                                    <div>{{ movie.year }} · ★ {{ movie.voteAverage }}/10</div>
                                    <div>{{ movie.genres.slice(0, 2).join(', ') }}</div>
                                    <div class="gallery-actions">
                                        <button class="small-button" @click="openMovie(movie)">
                                            View
                                        </button>
                                        <button
                                            class="small-button"
                                            @click="saveCatalogMovie(movie)"
                                        >
                                            Save
                                        </button>
                                    </div>
                                </div>
                            </article>
                        </div>

                        <div ref="sentinel" class="loading-line">
                            <span v-if="busy">Loading more movies...</span>
                            <span v-else-if="galleryHasMore">Scroll down for more movies...</span>
                            <span v-else>End of the movie list.</span>
                        </div>
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'add'">
                <div class="two-column">
                    <aside>
                        <div class="retro-panel">
                            <div class="panel-title">Add from Catalogue</div>
                            <div class="panel-body">
                                <p>
                                    Search our movie catalogue and click <strong>Save</strong>.
                                </p>
                                <button class="retro-button primary" @click="go('browse')">
                                    Browse Movies
                                </button>
                            </div>
                        </div>
                    </aside>

                    <div>
                        <div class="retro-panel">
                            <div class="panel-title">Upload a Movie Picture</div>
                            <form @submit.prevent="addManualMovie">
                                <table class="form-table">
                                    <tr>
                                        <th>Movie Title <span class="required">*</span></th>
                                        <td><input v-model="manualMovieForm.title" class="retro-input" required></td>
                                    </tr>
                                    <tr>
                                        <th>Image URL <span class="required">*</span></th>
                                        <td>
                                            <input v-model="manualMovieForm.imageUrl" type="url" class="retro-input" required>
                                            <div class="form-note">
                                                The backend stores the URL and sends it back to My Movies.
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <th>Personal Rating</th>
                                        <td>
                                            <select v-model="manualMovieForm.personalRating" class="retro-input">
                                                <option value="">No rating</option>
                                                <option v-for="n in 10" :key="n" :value="n">{{ n }}/10</option>
                                            </select>
                                        </td>
                                    </tr>
                                    <tr>
                                        <th>Personal Review</th>
                                        <td>
                                            <textarea v-model="manualMovieForm.personalReview" rows="5" class="retro-input"></textarea>
                                        </td>
                                    </tr>
                                </table>
                                <div class="form-actions">
                                    <button class="retro-button primary" :disabled="busy">
                                        Add Image
                                    </button>
                                </div>
                            </form>
                        </div>

                        <div
                            v-if="manualMovieForm.imageUrl"
                            class="retro-panel"
                        >
                            <div class="panel-title">Image Preview</div>
                            <div class="panel-body" style="text-align:center">
                                <img
                                    :src="manualMovieForm.imageUrl"
                                    alt="Image preview"
                                    style="max-width:250px; max-height:350px; border:1px solid #777"
                                >
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'my-movies'">
                <div class="retro-panel">
                    <div class="panel-title">{{ user.firstName }}'s Movie Pictures</div>
                    <div class="panel-body">
                        <div v-if="myMovies.length" class="gallery-grid">
                            <article
                                v-for="movie in myMovies"
                                :key="movie.id"
                                class="gallery-card"
                            >
                                <img :src="movie.imageUrl" :alt="movie.title">
                                <div class="gallery-card-body">
                                    <h3>{{ movie.title }}</h3>
                                    <div v-if="movie.year">{{ movie.year }}</div>
                                    <div v-if="movie.personalRating">
                                        My rating: {{ movie.personalRating }}/10
                                    </div>
                                    <div class="gallery-actions">
                                        <button class="small-button" @click="openEditMovie(movie)">
                                            Edit
                                        </button>
                                        <button class="small-button" @click="deleteMovie(movie)">
                                            Delete
                                        </button>
                                        <select
                                            class="small-button"
                                            :value="movie.topPosition || ''"
                                            @change="setTop8(movie, $event.target.value)"
                                        >
                                            <option value="">Top 8...</option>
                                            <option v-for="n in 8" :key="n" :value="n">
                                                Position {{ n }}
                                            </option>
                                        </select>
                                    </div>
                                </div>
                            </article>
                        </div>
                        <div v-else class="empty-state">
                            No saved movies yet.
                            <a href="#" @click.prevent="go('browse')">Browse the movie catalogue.</a>
                        </div>
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'top8'">
                <div class="retro-panel">
                    <div class="panel-title">{{ user.firstName }}'s Top 8 Movies</div>
                    <div class="panel-body">
                        <div v-if="top8.length" class="top8-grid">
                            <div v-for="item in top8" :key="item.position" class="top8-row">
                                <strong>{{ item.position }}.</strong>
                                <img :src="item.movie.imageUrl" :alt="item.movie.title">
                                <div>
                                    <a href="#">{{ item.movie.title }}</a><br>
                                    <button
                                        class="small-button"
                                        @click="removeTop8(item.movie)"
                                    >
                                        Remove
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div v-else class="empty-state">
                            Save movies, then choose positions 1–8 from My Movies.
                        </div>
                    </div>
                </div>

                <div class="retro-panel">
                    <div class="panel-title">Choose Your Top 8</div>
                    <div class="panel-body">
                        <div v-for="movie in myMovies" :key="movie.id" class="comment-row">
                            <strong>{{ movie.title }}</strong>
                            <select
                                class="small-button"
                                :value="movie.topPosition || ''"
                                @change="setTop8(movie, $event.target.value)"
                                style="float:right"
                            >
                                <option value="">Select position</option>
                                <option v-for="n in 8" :key="n" :value="n">
                                    {{ n }}
                                </option>
                            </select>
                        </div>
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'find-users'">
                <div class="retro-panel">
                    <div class="panel-title">Find a MovieSpace User</div>
                    <div class="panel-body">
                        <p>Enter a username to find another MovieSpace member.</p>
                        <div class="gallery-toolbar">
                            <input
                                v-model="userSearch"
                                class="retro-input"
                                placeholder="Search username..."
                                @keyup.enter="searchUsers"
                            >
                            <button class="retro-button primary" @click="searchUsers">
                                Find User
                            </button>
                        </div>

                        <div v-if="userResults.length">
                            <div
                                v-for="member in userResults"
                                :key="member.id"
                                class="comment-row"
                                style="display:flex;align-items:center;gap:12px"
                            >
                                <img
                                    :src="member.avatarUrl || '/assets/no-avatar.svg'"
                                    alt="User avatar"
                                    style="width:64px;height:64px;object-fit:cover;border:1px solid #777"
                                >
                                <div style="flex:1">
                                    <strong>{{ member.username }}</strong><br>
                                    {{ member.firstName }} {{ member.lastName }}<br>
                                    <span>{{ member.favoriteGenres || 'Movie fan' }}</span>
                                </div>
                                <button
                                    class="retro-button"
                                    @click="viewUserProfile(member.username)"
                                >
                                    View Profile
                                </button>
                            </div>
                        </div>
                        <div v-else-if="userSearch" class="empty-state">
                            No matching users yet. Press “Find User” to search.
                        </div>
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'user-profile' && viewedUser">
                <div class="two-column">
                    <aside>
                        <div class="retro-panel">
                            <div class="panel-title">{{ viewedUser.user.username }}'s Profile</div>
                            <div class="panel-body profile-summary">
                                <img
                                    :src="viewedUser.user.avatarUrl || '/assets/no-avatar.svg'"
                                    class="profile-avatar"
                                    alt="Profile avatar"
                                >
                                <div class="online">Online on MovieSpace</div>
                                <p><strong>{{ viewedUser.user.firstName }} {{ viewedUser.user.lastName }}</strong></p>
                                <p>{{ viewedUser.user.bio || 'No biography yet.' }}</p>
                            </div>
                        </div>

                        <div class="retro-panel">
                            <div class="panel-title">Contacting {{ viewedUser.user.firstName }}</div>
                            <div class="panel-body contact-grid">
                                <a href="#" @click.prevent="showMessage('Message feature prepared for demo.')"><span>✉</span>Send Message</a>
                                <a href="#" @click.prevent="showMessage('Friend request sent to ' + viewedUser.user.username + '.')"><span>♙</span>Add to Friends</a>
                                <a href="#" @click.prevent="showMessage(viewedUser.user.username + ' is currently online.')"><span>☻</span>Instant Message</a>
                                <a href="#" @click.prevent="showMessage('Group invitation prepared.')"><span>♣</span>Add to Group</a>
                                <a href="#" @click.prevent="showMessage('Profile link ready to forward.')"><span>➜</span>Forward to Friend</a>
                                <a href="#" @click.prevent="showMessage(viewedUser.user.username + ' added to favorites.')"><span>★</span>Add to Favorites</a>
                            </div>
                        </div>

                        <div class="retro-panel">
                            <div class="panel-title">Details</div>
                            <div class="panel-body">
                                <dl class="detail-grid">
                                    <dt>Username:</dt><dd>{{ viewedUser.user.username }}</dd>
                                    <dt>Mood:</dt><dd>{{ viewedUser.user.mood || 'Cinematic' }}</dd>
                                    <dt>Status:</dt><dd>{{ viewedUser.user.currentStatus || '' }}</dd>
                                    <dt>Genres:</dt><dd>{{ viewedUser.user.favoriteGenres || 'Not listed' }}</dd>
                                </dl>
                            </div>
                        </div>
                    </aside>
                    <div>
                        <div class="retro-panel">
                            <div class="panel-title">{{ viewedUser.user.username }}'s Top 8 Movies</div>
                            <div class="panel-body">
                                <div v-if="viewedUser.top8.length" class="top8-grid">
                                    <div v-for="item in viewedUser.top8" :key="item.position" class="top8-row">
                                        <strong>{{ item.position }}.</strong>
                                        <img :src="item.movie.imageUrl" :alt="item.movie.title">
                                        <span>{{ item.movie.title }}</span>
                                    </div>
                                </div>
                                <div v-else class="empty-state">No Top 8 selected.</div>
                            </div>
                        </div>
                        <div class="retro-panel">
                            <div class="panel-title">Latest Movie Pictures</div>
                            <div class="panel-body">
                                <div v-if="viewedUser.latestMovies.length" class="movie-strip">
                                    <div v-for="movie in viewedUser.latestMovies.slice(0,5)" :key="movie.id" class="movie-tile">
                                        <img :src="movie.imageUrl" :alt="movie.title">
                                        <strong>{{ movie.title }}</strong>
                                    </div>
                                </div>
                                <div v-else class="empty-state">No movies saved.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section v-else-if="page === 'profile'">
                <div class="retro-panel">
                    <div class="panel-title">Edit My MovieSpace Profile</div>
                    <form @submit.prevent="updateProfile">
                        <table class="form-table">
                            <tr>
                                <th>First Name</th>
                                <td><input v-model="profileForm.firstName" class="retro-input" required></td>
                            </tr>
                            <tr>
                                <th>Last Name</th>
                                <td><input v-model="profileForm.lastName" class="retro-input" required></td>
                            </tr>
                            <tr>
                                <th>Email</th>
                                <td><input v-model="profileForm.email" type="email" class="retro-input" required></td>
                            </tr>
                            <tr>
                                <th>Avatar URL</th>
                                <td><input v-model="profileForm.avatarUrl" type="url" class="retro-input"></td>
                            </tr>
                            <tr>
                                <th>About Me</th>
                                <td><textarea v-model="profileForm.bio" rows="5" class="retro-input"></textarea></td>
                            </tr>
                            <tr>
                                <th>Favorite Genres</th>
                                <td><input v-model="profileForm.favoriteGenres" class="retro-input"></td>
                            </tr>
                            <tr>
                                <th>Mood</th>
                                <td><input v-model="profileForm.mood" class="retro-input"></td>
                            </tr>
                            <tr>
                                <th>Current Status</th>
                                <td><textarea v-model="profileForm.currentStatus" rows="3" class="retro-input"></textarea></td>
                            </tr>
                        </table>
                        <div class="form-actions">
                            <button class="retro-button primary" :disabled="busy">
                                Save Profile
                            </button>
                            <button
                                type="button"
                                class="retro-button danger"
                                @click="deleteAccount"
                            >
                                Delete Account
                            </button>
                        </div>
                    </form>
                </div>
            </section>
        </main>

        <div v-if="snowmanVisible" class="xp-snowman-assistant" role="status" aria-live="polite">
            <div class="xp-speech">Hello, I'm Olaf!</div>
            <div class="snowman-character" aria-label="A cheerful waving snowman">
                <div class="snowman-arm left-arm"></div>
                <div class="snowman-arm right-arm"></div>
                <div class="snowball body-bottom"></div>
                <div class="snowball body-middle"><span class="button-dot one"></span><span class="button-dot two"></span></div>
                <div class="snowball snow-head">
                    <span class="snow-eye left"></span><span class="snow-eye right"></span>
                    <span class="carrot-nose"></span>
                    <span class="snow-smile"></span>
                    <span class="twig-hair h1"></span><span class="twig-hair h2"></span><span class="twig-hair h3"></span>
                </div>
            </div>
        </div>

        <footer class="site-footer">
            <div class="footer-links">
                <a href="#" @click.prevent="go('about')">About MovieSpace</a> |
                <a href="#">Terms</a> |
                <a href="#">Privacy</a> |
                <a href="#">Safety Tips</a>
            </div>
            © 2026 MovieSpace — A production of ESIEA × UMICH.
            Movie catalogue data is derived from TMDB/Kaggle for educational use.
        </footer>

        <div v-if="selectedMovie" class="modal-cover" @click.self="selectedMovie = null">
            <div class="modal-box">
                <div class="modal-title">
                    {{ selectedMovie.title }}
                    <button style="float:right" @click="selectedMovie = null">×</button>
                </div>
                <div class="modal-body">
                    <div class="movie-list-row">
                        <img :src="selectedMovie.posterUrl" :alt="selectedMovie.title">
                        <div>
                            <p><strong>Year:</strong> {{ selectedMovie.year }}</p>
                            <p><strong>Rating:</strong> {{ selectedMovie.voteAverage }}/10</p>
                            <p><strong>Genres:</strong> {{ selectedMovie.genres.join(', ') }}</p>
                        </div>
                    </div>
                    <p>{{ selectedMovie.overview }}</p>

                    <div class="retro-panel" style="margin-top:12px">
                        <div class="panel-title orange">Movie Comments</div>
                        <div class="panel-body">
                            <div v-if="movieComments.length">
                                <div v-for="comment in movieComments" :key="comment.id" class="comment-row">
                                    <span class="comment-author">{{ comment.author?.username || 'MovieSpace user' }}</span>
                                    — {{ comment.commentText }}
                                    <em style="float:right">{{ formatDate(comment.createdAt) }}</em>
                                </div>
                            </div>
                            <div v-else class="empty-state">No comments for this movie yet.</div>

                            <div v-if="loggedIn" style="margin-top:10px">
                                <textarea
                                    v-model="movieCommentText"
                                    class="retro-input"
                                    rows="3"
                                    placeholder="Write a comment about this movie..."
                                ></textarea>
                                <button class="retro-button primary" @click="postMovieComment">
                                    Post Movie Comment
                                </button>
                            </div>
                            <p v-else><a href="#" @click.prevent="go('login')">Log in to comment.</a></p>
                        </div>
                    </div>

                    <button class="retro-button primary" @click="saveCatalogMovie(selectedMovie)">
                        Save Movie
                    </button>
                    <button class="retro-button" @click="selectedMovie = null">Close</button>
                </div>
            </div>
        </div>

        <div v-if="editMovie" class="modal-cover" @click.self="editMovie = null">
            <div class="modal-box">
                <div class="modal-title">Edit {{ editMovie.title }}</div>
                <div class="modal-body">
                    <label><strong>Personal Rating</strong></label>
                    <select v-model="editMovie.personalRating" class="retro-input">
                        <option value="">No rating</option>
                        <option v-for="n in 10" :key="n" :value="n">{{ n }}/10</option>
                    </select>

                    <label style="display:block;margin-top:10px">
                        <strong>Personal Review</strong>
                    </label>
                    <textarea v-model="editMovie.personalReview" rows="5" class="retro-input"></textarea>

                    <button class="retro-button primary" @click="updateMovie">Save</button>
                    <button class="retro-button" @click="editMovie = null">Cancel</button>
                </div>
            </div>
        </div>
    </div>
    `
};

const vuetify = createVuetify();
createApp(App).use(vuetify).mount("#app");
