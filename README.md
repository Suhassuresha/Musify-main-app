# Musify main app

The React host application for Musify. It provides a demo sign-in screen and loads the music library from the companion repository through Vite Module Federation.

## Repositories

- Host: [Musify-main-app](https://github.com/Suhassuresha/Musify-main-app)
- Remote library: [Musify-music-library](https://github.com/Suhassuresha/Musify-music-library)

## Features

- React 19 interface built with Vite.
- Demo admin and user roles, stored in browser `localStorage`.
- Remote `MusicLibrary` component loaded from the library deployment.
- Role-aware controls for browsing and managing the sample catalogue.

## Run locally

Requirements: Node.js and npm. Start the remote first, then start the host in a second terminal:

```bash
git clone https://github.com/Suhassuresha/Musify-music-library.git
cd Musify-music-library
npm install
npm run dev
```

```bash
git clone https://github.com/Suhassuresha/Musify-main-app.git
cd Musify-main-app
npm install
npm run dev
```

Vite prints the local host URL when it starts. The federation target is configured in `vite.config.js`; update it if the remote is served from another URL.

## Demo access

The sign-in values are hard-coded in `src/AuthContext.jsx`:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@musify.com` | `admin123` |
| User | `user@musify.com` | `user123` |

These are demo-only credentials. Authentication and role selection run in the browser and do not protect data or provide real identity verification.

## Build

```bash
npm run build
npm run preview
```

## Deployment note

The host's `vite.config.js` currently points to `https://musify-music-library.vercel.app/assets/remoteEntry.js`. Deploy the remote and confirm that URL is reachable before deploying the host. This integration is a learning project and should not be used as a security boundary.
