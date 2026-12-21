# Work Orders

## Install on iPhone

Serve the **contents of dist** together on a static HTTPS host. No build or server-side app is needed for that folder. Keep sw.js next to index.html and serve it as JavaScript without long-term HTTP caching. Keep the same origin and directory on updates. Opening index.html directly from Files will not install the app.

Open the address in Safari while connected. Tap Share → Add to Home Screen, enable Open as Web App if offered, and launch the icon once online. Set your name, next number and crew under Settings in the installed app. Confirm the app opens in airplane mode before going to a job. Use the installed copy consistently as Safari and the standalone app may have separate storage.

## Data and backups

Orders start empty. Saving consumes a number, canceling does not. Duplicate copies the photos and billing information too. Photo captions use Before 1, After 1 and so on. Each PDF page is an image at 180 dpi to keep the exported layout identical to preview. Text is not searchable. Use Download if file sharing is unavailable.

Settings → Export backup creates an unencrypted JSON file including photos. Keep it somewhere private outside browser storage. Back up regularly and before changing devices, domains, clearing data or importing. Import replaces all orders and settings after confirmation and retains the highest next number. Use only your own trusted backups. No remote recovery or device sync is provided.

## Development

Use Node 22.20+ and npm install, then npm run dev. Run npm run build to rebuild dist and generate the offline service worker. Run npm run preview to try the production build locally. The worker is enabled in production builds only. The included dist was built with locally cached packages. No dependency lockfile is included.

After building, npm test starts its own preview server and uses installed Google Chrome via Playwright at 390 × 844. It tests a fresh temporary profile offline with both sample jobs, placeholder image uploads, PDF page counts, edit, duplicate, delete and JSON restore. Check camera capture, share sheet, install and offline relaunch on a physical iPhone before relying on it.
