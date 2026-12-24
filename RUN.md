# Run Misinterpreter locally

```bash
cd app
npm install        # first time only
npm run dev        # http://localhost:5143/
```

Other commands, from `app/`:

- `npm test` runs the unit tests. It needs `python3` on the PATH, because every built-in question is checked against real Python.
- `npm run eval` runs the 400-student simulation again and rewrites `src/data/eval.json` (about a minute).
- `npm run build` makes a static site in `app/dist/`. Paths are relative, so it works from any folder.

These need the built site running (`npm run build && npm run preview -- --port 5143`) and a Chromium from `npx playwright install chromium`. Set `CHROME` to its path if it is not found.

- `npm run flow` does the whole job in a browser, as a teacher and as a student.
- `npm run pages -- <folder>` opens every page at three sizes, saves a picture of each, and fails on sideways scroll, overlapping words, small text or errors.
- `node e2e/gallery.mjs ../docs` makes the pictures in `docs/` again, except `04-printouts.png`, which is three pages from the print dialog's "Save as PDF".

Work is kept in the browser's localStorage under `misinterpreter.v1`. The **Your data** page saves a backup, opens one, or deletes everything.
