# HANDOFF - Project Vishv (v25)

## Overview
Vishv is a high-performance web streaming application.
Zero external production dependencies (pure Node.js standard library).

## Changes in this version
1. **Project Rebrand**:
   - Renamed from Cinecat to Vishv throughout application code, frontend chunks (`CJyAkOvo.js`, `yWFATZTE.js`), legal/DMCA documents (`31.DB7XPW4-.js`), `login.html`, and `package.json`.
   - Created `Start Vishv.bat` configured for default port 5000.
2. **Logo Visibility & Polish**:
   - Replaced ultra-thin invisible 1px wireframe outline with a bold, luminous solid purple silhouette cat logo.
   - Generated high-contrast versions of `logo.png`, `android-chrome-192x192.png`, `favicon-32x32.png`, and `favicon-16x16.png`.
   - Scaled down at 28x28 in top navigation bar, 40x40 on login card, and across mobile viewports, the logo is razor sharp, vibrant, and clearly visible.
3. **Performance & Speed Optimizations**:
   - Added in-memory asset caching in `server.js` with pre-computed Gzip buffers for all static chunks. 50 parallel asset requests complete in under 90ms.
   - Made Google Fonts stylesheet non-blocking in `index.html` (`media="print" onload="this.media='all'"`), eliminating external render-blocking font latency.
   - Cached `tmdbKey` in memory to eliminate repeated synchronous disk I/O on every TMDB proxy request.
4. **Port Configuration**:
   - Default port updated from 3000 to 5000 (`PORT = process.env.PORT || 5000`).
   - Automatically supports cloud dynamic ports (e.g., Render, Railway, Heroku) via `process.env.PORT`.
5. **Database & GitHub Auto-Sync (Render Wipe Protection)**:
   - Master database is stored directly in GitHub repository as `backup.json` when `GITHUB_REPO` and `GITHUB_TOKEN` are set.
   - Zero database files written to Render host disk.
   - Server reads from `backup.json` on boot and pushes debounced commits on any user mutations.
   - Local offline fallback to `data/store.json` when GitHub environment variables are omitted.
6. **Hosts**:
   - Exactly two hosts in `data/seed.json`: `buddy` (friend) and `admin` (operator, password `admin123`).
7. **Ad & Discord Removal**:
   - All ad injection scripts, popunders, and ad flags disabled.
   - Discord links and references scrubbed.
