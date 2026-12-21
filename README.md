# Musify

Musify is a responsive independent-music discovery app. It searches Jamendo's catalog, streams tracks in an in-app player, and keeps liked tracks and playlists in the current browser.

**Live app:** [musify-azure-alpha.vercel.app](https://musify-azure-alpha.vercel.app/)

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

The development server needs a Jamendo client ID. Create `.env.local` with the ID from your Jamendo developer app:

```bash
VITE_JAMENDO_CLIENT_ID=your_client_id
```

The client ID is a public identifier used by Jamendo's read API. `.env.local` is ignored by Git. Set the same variable in the deployment environment before building.

## Features

- Search the Jamendo catalog by track, artist, album, and tags.
- Browse a set of music moods and play the returned audio streams.
- Play, pause, skip, seek, adjust volume, and keep an upcoming queue.
- Save liked tracks and create playlists in browser storage.
- Open Jamendo track details or the Creative Commons license returned for a track.
- Responsive dark interface with keyboard search shortcut (`⌘ K` / `Ctrl K`).

## Architecture

This is one React/Vite application. The browser calls Jamendo's read-only API directly, and the HTML audio element plays Jamendo's returned stream URL. User-specific data is stored in `localStorage`; there is no account system or backend service. The public API client ID is configurable with `VITE_JAMENDO_CLIENT_ID`.

Jamendo track licenses vary. Musify links to the returned license when available and the Jamendo track page otherwise; follow the license and Jamendo's developer terms when using or sharing music.

## Build and preview

```bash
npm run build
npm run preview
```
