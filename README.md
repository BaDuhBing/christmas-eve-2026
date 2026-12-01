# Christmas Eve 2026 invite

A small static invite page (`docs/`, served by GitHub Pages) backed by a Google Apps Script web app (`apps-script/Code.gs`) that reads and writes a private Google Sheet.

- No guest data lives in this repo. The page loads everything from the Apps Script URL at runtime.
- To point the page at a new Apps Script deployment, edit the one line in `docs/config.js`.
