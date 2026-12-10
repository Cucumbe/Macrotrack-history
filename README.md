# MacroTrack — Isolated Historical Copy

This package runs the original MacroTrack **2.18.46** client application with an independent, preloaded historical dataset. It preserves the app's original interface, client-side statistical calculations, analytics, charts, energy-balance models, weight tools, and diary workflows. It is not a redesigned dashboard or a clone of the UI.

## Data loaded

- **31,959 diary entries** from `Data for D1 and D2 Expanded.csv`, across **3,245 dates** (2016-12-31 to 2026-11-27).
- **747 Quick Add-named entries are retained**, along with every other food row in the expanded CSV.
- **1,303 actual weight records** from the `Weight (lbs)` column only in `Data for D1 and D2 Fixed.csv`. Weight values are stored/displayed in pounds. No nutrient column from the fixed file is imported.
- **55 synthetic interpolated weight points** are added at the minimum count needed to split every actual-measurement gap into intervals of 14 days or less. They are marked as synthetic, displayed separately from actual weigh-ins, and are not treated as actual observations. The original 1,303 measurements are unchanged.
- D1/D2 use synthetic points only for the 14-day gap-coverage eligibility check. All model fitting, trend estimates, train/holdout checks, bootstrap resampling, sample counts and uncertainty intervals use actual weigh-ins only. Interpolation does not create new empirical evidence or improve the uncertainty of the underlying measurements.
- The Maintenance & TDEE section scans the active profile's actual diary, logging-completeness events and weight records to identify candidate D1/D2 date windows. It applies each model's calendar-length, diary-coverage, weekday/weekend, missing-run, actual-weigh-in count/span/endpoint and synthetic-weight gap-coverage thresholds, ranks candidate windows, and runs the complete estimator on the three highest-ranked candidates per model. Only candidates whose full estimator returns `readinessState: ready` appear as selectable ranges. If none pass, the selector remains disabled and displays the best-ranked tested candidate, its actual rejection reason, and the number fully evaluated versus pre-screened. The scan is deliberately limited to three full model runs per estimator to keep it responsive on mobile; it does not claim that untested candidates are valid. D1's stability/equivalence and uncertainty checks and D2's physiological-input, Hall-fit, held-out validation and bootstrap checks are not bypassed or relaxed. The scanner runs off the main thread and does not edit diary or weight records.
- D1/D2 also derive minimal **virtual diary-gap bridge markers** for the maximum consecutive unobserved-day check. For the imported 2017-01-01 to 2026-11-24 calibration horizon, D1 derives 9 markers to reduce the longest unobserved run from 117 to 14 days; D2 derives 26 markers to reduce it to 7 days. Markers are recalculated from current diary state and are not saved as diary records. They are placed only inside uninterrupted, wholly unobserved date runs with no food entries, Partial/Complete status, exclusions, or integrity flags. They do not mark dates Complete, create foods, impute calories, increase diary coverage, or enter model intake inputs. The original 373 unobserved days remain unobserved and continue to be handled by D2's separately labelled missing-day sensitivity scenarios.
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
4. Open the published Pages URL. A fresh install initializes the full dataset in its dedicated IndexedDB store. When updating an existing isolated app, the version 3 seed migration repairs an installation when the diary is empty and there are no actual (non-synthetic) weigh-ins. It restores the bundled diary and actual weights, fills only missing completeness-event dates, and preserves existing settings and other records. When diary entries or actual weigh-ins already exist, they remain authoritative; only missing synthetic weight-gap bridge points are appended. Do not clear site data during this update.

## Reset the isolated copy

To return to the original imported starting dataset (including the 55 clearly labeled synthetic bridge points), remove the IndexedDB database named `MacroTrack-Isolated-Historical-20261209-v1` for the Pages site origin and reload. This does not affect the original MacroTrack app's localStorage data.


### GitHub Pages upload note
The historical seed is stored as `initial-data.json.gz` to keep the individual file below GitHub web upload limits. The app decompresses it in the browser before importing it into its isolated IndexedDB database. Upload this file alongside `index.html`, `app.js`, and the other root files. Use a current version of Safari, Chrome, or Edge with `DecompressionStream` support.


## D1/D2 automatic range suggestions

Version 2.18.46 corrects the range selector so a date window is selectable only after the complete corresponding D1 or D2 estimator reports it as ready. Structurally eligible windows that fail the actual stability, uncertainty, weight-variation, held-out-fit or bootstrap tests are not offered as valid selections. Discovery fully evaluates the three highest-ranked candidates per model to keep the scan responsive; when none pass, it reports the best-ranked tested range and rejection reason rather than presenting a non-working range as recommended. No model thresholds, diary data, or weigh-in records are changed.

## Repairing an empty historical installation

Version 2.18.46 checks the isolated IndexedDB database during startup. If the seed-version marker exists but the diary-food collection is empty and there are no actual (non-synthetic) weigh-ins, it restores the bundled diary and actual weight history from `initial-data.json.gz`. Existing synthetic weight points are retained where they do not collide with restored actual measurements. Existing logging-completeness events are preserved and only missing source dates are added. User settings are preserved. This repair is intended for installations that previously displayed zero recorded-activity dates and empty D1/D2 inputs.
