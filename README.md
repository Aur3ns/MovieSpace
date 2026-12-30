<div align="center">

<img src="docs/assets/moviespace-cover.png" alt="MovieSpace — original university project presentation cover" width="100%">

# MovieSpace

**A social space for film enthusiasts, inspired by the social web of the early 2000s.**

[Presentation](presentation/MovieSpace_Presentation.pptx) · [Run locally](#run-locally)

<img alt="Vue 3" src="https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white">
<img alt="Vuetify" src="https://img.shields.io/badge/Vuetify-3-1867c0?logo=vuetify&logoColor=white">
<img alt="Node.js" src="https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white">
<img alt="MySQL" src="https://img.shields.io/badge/MySQL-Relational%20database-4479a1?logo=mysql&logoColor=white">

University of Michigan–Dearborn × ESIEA · Summer 2026

</div>

## About

MovieSpace is a full-stack academic web application that combines a film catalogue with a retro social network. Users can discover films, build personal collections, customize their profiles, choose their Top 8 movies, and interact through comments.

Developed during the summer 2026 engineering program at the University of Michigan–Dearborn. Original project team: **Chadi Charkaoui and Stanislas Provot**.

| 300 films | 27 REST endpoints | 6 relational tables |
| :---: | :---: | :---: |
| Local catalogue seed | Express API | MySQL schema |

## Features

- Account registration and login with bcrypt password hashing and server-side sessions.
- Personal profiles, film collections, Top 8 favorites and user discovery.
- Movie and profile comments, catalogue search and pagination.
- Vue 3 and Vuetify interface with a retro-inspired design.
- MySQL persistence, optional TMDB integration and an in-memory demo mode.

## Screenshots

Screenshots taken from the original final-project presentation, showing the actual MovieSpace interface.

### Film discovery

<img src="docs/assets/moviespace-catalogue.png" alt="MovieSpace catalogue with film cards, search and TMDB integration" width="100%">

### Personal profiles

<img src="docs/assets/moviespace-profile.png" alt="MovieSpace user profile with film favorites, Top 8, and profile customization" width="100%">

### Social features and film details

| User discovery | Movie details and comments |
| :---: | :---: |
| <img src="docs/assets/moviespace-users.png" alt="MovieSpace user search" width="100%"> | <img src="docs/assets/moviespace-details.png" alt="MovieSpace film details and comments dialog" width="100%"> |

### Home page

<img src="docs/assets/moviespace-about.png" alt="Original MovieSpace homepage" width="100%">

## Architecture

```mermaid
flowchart LR
    UI[Vue 3 / Vuetify] -->|HTTP / JSON| API[Node.js / Express]
    API --> Auth[Sessions / bcrypt]
    API --> DB[(MySQL)]
    API --> TMDB[TMDB API]
    API -. Demo mode .-> Seed[Local film catalogue]
```

## Run locally

Requires Node.js and npm. The quickest way to explore the original application is the local demo mode, which requires neither MySQL nor a TMDB token.

```bash
npm ci
npm run demo
```

Open **http://127.0.0.1:3000**. Create a demo account to explore the features. In-memory changes are lost on restart.

For persistent storage, install MySQL and create a local database account, then:

```bash
cp .env.example .env
# Set the database configuration in .env. Optionally add your own TMDB token.
# Use a fresh local database: database.sql drops existing MovieSpace tables.
mysql -u root -p < database.sql
npm run import:movies
npm start
```

## Project files

- `public/` — original Vue/Vuetify frontend
- `server.js` — Express application and REST API
- `database.sql` — relational schema
- `data/` and `scripts/` — catalogue and import helpers
- [Postman collection](postman_collection.json) — API documentation and requests
- [Original presentation (PowerPoint)](presentation/MovieSpace_Presentation.pptx) — final university presentation
- `docs/assets/` — original presentation screenshots

## Publication notes

This is a cleaned academic-project snapshot, not a production service. Local secrets, installed dependencies and copied movie synopses are excluded; the public catalogue retains film metadata. The server defaults to localhost and generates a temporary session secret when none is configured. The original course presentation is retained; university branding denotes the academic context, not an endorsement. The optional winter music tribute is omitted from the public source.

MovieSpace uses the TMDB API but is not endorsed or certified by TMDB. Movie artwork and associated rights remain with their respective owners; no bulk poster archive is included.
