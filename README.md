# Meal Coach · React frontend

Meal Coach helps people review what they ate and decide what to eat next. Log a meal in words or from a photo, explore estimated nutrition and food patterns, and ask for an idea based on previous meals.

**[Backend and database setup](https://github.com/cloud-demo-projects/demo-ai-meal-intelligence-coach#readme) · [Run locally](#run-locally) · [Technical design](#technical-design) · [Roadmap](#roadmap)**

> **Demo status** — Use synthetic profiles, photos and readings only. Anyone with access can switch profiles and see saved data. Profile selection provides no authentication. AI estimates are separate from measured glucose.

## Features

| Screen | What you can do |
| --- | --- |
| **Overview** | Create a profile, log breakfast, lunch, dinner or a snack, and revisit saved meals. Enter text or upload a photo and edit its description before saving. |
| **Nutrition and coaching** | See estimated calories, protein, carbs, fat and fibre, meal and ingredient impact scores, and coaching based on earlier meals. Older entries may have missing estimates. |
| **Foods** | Search ingredients, filter for repeated foods, and sort by frequency or average estimated impact. |
| **Trends** | Explore 7, 30 or 90 days of estimates, inspect individual days and compare the previous period. Gaps represent missing estimates. |
| **Glucose** | Record optional measurements in mg/dL or mmol/L. Save a standalone reading or link a before/after reading to a meal. |
| **Meal Ideas** | Request a meal in everyday language or search the journal by meal type and food. Review AI impact badges alongside separately recorded readings. |

### How personalization works

Try **“Suggest a low-carb, high-protein lunch using foods I often eat.”** The API sends the request, up to 30 recent meal descriptions and up to 20 frequent foods to Azure OpenAI. With no history, the suggestion uses the request alone. The result includes a dish, preparation steps and a reason. Requesting an idea does not log a meal.

New AI estimates use **1–3 low, 4–7 medium and 8–10 high**. Older categorical ratings contribute 2, 5.5 or 9 to averages. Saved coaching may show the original three-point scale. Glucose readings are optional and currently excluded from AI scoring and meal suggestions.

## Run locally

Use Node.js and npm with the committed [lockfile](package-lock.json). The examples use PowerShell. The frontend and API run in separate terminals.

1. **Start the API.** Follow the [backend setup](https://github.com/cloud-demo-projects/demo-ai-meal-intelligence-coach#run-locally) to configure Supabase and Azure OpenAI. From the backend's `src` folder with its Python environment active, run `func start`. Check that `http://localhost:7071/api/users?limit=1` returns a JSON array, which may be empty.
2. **Start the UI** in a second terminal. Skip the clone if you already have this repository.

```powershell
git clone https://github.com/cloud-demo-projects/demo-agentic-ai-frontend.git
Set-Location demo-agentic-ai-frontend
npm ci
npm start
```

3. Open [localhost:3000](http://localhost:3000). Create a test profile with `demo@example.com` or select an existing demo profile.
4. Choose **Log a meal**, enter “Two eggs, a slice of toast and an apple” and select **Save & analyze**. Reload to verify journal persistence. Open **Meal Ideas** to try a request. You can skip glucose tracking entirely.

### API configuration

The committed `.env` uses `REACT_APP_API_URL=/api`. During development, the proxy in [package.json](package.json) forwards API calls to `http://localhost:7071`. No browser-side credentials are needed for the default local setup.

For a different backend, set `REACT_APP_API_URL` in `.env.local` to the API base URL including `/api`, then restart the dev server. A different origin needs CORS configured on the server. For a production build, configure the URL before building or route `/api` through the hosting layer. The development proxy does not ship with the static files.

**Keep secrets server-side.** Browser configuration is public. Never put Supabase credentials, Azure OpenAI keys or Function keys in `REACT_APP_*` variables.

## Technical design

```mermaid
flowchart LR
    UI[React screens] --> API[Axios API modules]
    API -->|/api| Host[Azure Functions]
    Host --> DB[(Supabase Postgres)]
    Host --> AI[Azure OpenAI]
```

| Code | Responsibility |
| --- | --- |
| [App.js](src/App.js) and [UserPicker](src/components/UserPicker.js) | Navigation, active profile, shared meal form and session entries. The browser remembers the selected profile ID in session storage. |
| [API modules](src/api/) | Shared Axios client, 90-second timeout, error handling and feature-specific response checks. |
| [MealForm](src/components/MealForm.js), [PhotoUpload](src/components/PhotoUpload.js) and [MealReview](src/components/MealReview.js) | Text and image entry, review before saving, nutrition and coaching. |
| [useMealHistory](src/components/useMealHistory.js) | Fetch paginated meals, merge newly saved entries by ID and cancel stale requests. |
| [trendData](src/components/trendData.js) and [impactScale](src/components/impactScale.js) | Aggregate local calendar days, compare time periods and display impact bands. |
| [MealPlanner](src/components/MealPlanner.js) and [GoalInput](src/components/GoalInput.js) | Browse up to 100 meals and 100 readings, match by meal ID and request suggestions independently. |

The UI uses React 19, React Bootstrap, Bootstrap 5 and Bootstrap Icons. React Scripts runs development, tests and builds.

## Tests and build

Run from the repository root. Component and API tests use mocks and can run without cloud credentials.

```powershell
npm test -- --watchAll=false --runInBand
npm run build
```

The build produces `build/`. Use `npm test` for interactive watch mode.

| Symptom | What to check |
| --- | --- |
| Profiles fail to load or the UI receives HTML | Check the API URL, port 7071 and the `/api` prefix. Restart after changing environment variables. |
| A meal was saved without analysis | Check the backend's Azure deployment and logs. Review the journal before submitting again to avoid duplicates. |
| A photo is rejected | Use one still JPEG, PNG or WebP up to 8 MiB and 25 megapixels. Text entry remains available. |

## Roadmap

Proposed work, in priority order. These features are not included in the current MVP.

1. **Private accounts** — Sign-in, profile isolation, account deletion and privacy controls backed by server-side authorization.
2. **Easier corrections** — Edit or delete meals and readings. Add an **I ate this** action to review a suggested dish before logging it.
3. **Personal preferences** — Save goals, dietary preferences, allergies and exclusions. Let customers choose whether linked glucose observations inform ideas.
4. **Progress reviews** — Weekly summaries, clearer uncertainty indicators and feedback on whether a suggestion was useful.
5. **Optional integrations** — Explore importing readings from devices.
