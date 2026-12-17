# Run Misinterpreter locally

```bash
cd /Users/ronit/Documents/Hackathons/constructed/app
npm install        # first time only
npm run dev        # serves on port 5103
```

Open http://localhost:5103/

Other commands (from `app/`):

- `npm test` runs the test suite (interpreter vs CPython on every question, every belief detectable, sample students diagnosed correctly). Needs `python3` on PATH.
- `npm run eval` re-runs the 400-student simulation and rewrites `src/data/eval.json` (about a minute).
- `npm run build` produces a static site in `app/dist/` (relative paths, so it works on GitHub Pages from any subpath).
