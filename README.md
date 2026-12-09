# MacroTrack — Isolated Historical Copy

This package runs the original MacroTrack **2.18.42** client application with an independent, preloaded historical dataset. It preserves the app's original interface, client-side statistical calculations, analytics, charts, energy-balance models, weight tools, and diary workflows. It is not a redesigned dashboard or a clone of the UI.

## Data loaded

- **31,959 diary entries** from `Data for D1 and D2 Expanded.csv`, across **3,245 dates** (2016-12-31 to 2026-11-27).
- **747 Quick Add-named entries are retained**, along with every other food row in the expanded CSV.
- **1,303 actual weight records** from the `Weight (lbs)` column only in `Data for D1 and D2 Fixed.csv`. Weight values are stored/displayed in pounds. No nutrient column from the fixed file is imported.
- **55 synthetic interpolated weight points** are added at the minimum count needed to split every actual-measurement gap into intervals of 14 days or less. They are marked as synthetic, displayed separately from actual weigh-ins, and are not treated as actual observations. The original 1,303 measurements are unchanged.
- D1/D2 use synthetic points only for the 14-day gap-coverage eligibility check. All model fitting, trend estimates, train/holdout checks, bootstrap resampling, sample counts and uncertainty intervals use actual weigh-ins only. Interpolation does not create new empirical evidence or improve the uncertainty of the underlying measurements.
- **3,245 dates marked Complete**, matching the distinct dates in the expanded CSV.
- No saved-food templates or recently logged food catalog entries are prepopulated. Automatic Recent Foods updates are disabled in this isolated copy, so diary-only entries remain diary-only.

Missing source nutrients are stored as null and identified in the app's `unreported` metadata; true numeric zeros remain zero. The source calcium amount is preserved in mg (`calciumMg`) and converted to the app's native calcium `% DV` field using the same 1,300 mg daily value used by the app. Vitamin D `% DV` and sugar alcohol grams are retained as additional food fields and included in app analytics and CSV export.

## Isolation from the main MacroTrack app

- The app's former `localStorage` calls are redirected to a dedicated IndexedDB database named `MacroTrack-Isolated-Historical-20261209-v1`.
- It does not read or write the original app's browser `localStorage`, profile records, shared workspace records, or main app database.
- Shared-workspace synchronization and cloud backup/Worker routes are disabled in this copy.
- `worker.js` and `wrangler.jsonc` are intentionally not included. The package is a standalone static client.
- Changes made in this copy remain in its private IndexedDB database. They cannot propagate to the original MacroTrack app.

The app still uses the original client-side algorithms and math. Some original online Worker-dependent functions (shared profiles, cloud backup, and Worker-backed online food search) are unavailable because the Worker/server integration is deliberately excluded. Local diary, analytics, charting, modeling, import/export, and calculations remain available.

## Run locally

From the extracted folder, run a local static server in this folder:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/`. Do not open `index.html` directly as a `file://` URL; IndexedDB seed loading requires HTTP(S).

## Deploy as a separate GitHub Pages app

1. Create a new GitHub repository (preferably **private** because the imported history includes personal nutrition and weight data).
2. Extract this ZIP and upload the contents of this folder to the repository root. `index.html`, `app.js`, and `initial-data.json.gz` must all remain together at the root.
3. In repository Settings → Pages, select **Deploy from a branch**, choose `main`, and choose `/(root)`.
4. Open the published Pages URL. A fresh install initializes the full dataset in its dedicated IndexedDB store. When updating the prior 2.18.41 isolated app, the new version adds only missing synthetic bridge weights and preserves existing diary entries, settings, and actual weigh-ins. Do not clear the site data during this update.

## Reset the isolated copy

To return to the original imported starting dataset (including the 55 clearly labeled synthetic bridge points), remove the IndexedDB database named `MacroTrack-Isolated-Historical-20261209-v1` for the Pages site origin and reload. This does not affect the original MacroTrack app's localStorage data.


### GitHub Pages upload note
The historical seed is stored as `initial-data.json.gz` to keep the individual file below GitHub web upload limits. The app decompresses it in the browser before importing it into its isolated IndexedDB database. Upload this file alongside `index.html`, `app.js`, and the other root files. Use a current version of Safari, Chrome, or Edge with `DecompressionStream` support.
