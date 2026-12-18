# Relay | Shift handoff board

Relay gives operations teams one place to record outstanding issues and tell the next shift what to do. Each handoff item captures the affected service, priority, status, owner, and next step. The queue is ordered by the most recent update.

![Relay handoff board populated with fictional sample items](docs/relay-board.png)

[View the handoff editor](docs/relay-editor.png)

## Features

- Create a handoff with a title, affected service, and next step. Assign an owner when one is known.
- Move work from **Open** to **In progress** to **Resolved** and update the priority or owner as conditions change.
- Search across titles, services, owners, and next steps. Combine search with status and priority filters.
- See status totals for the entire queue. Click a summary card to filter by its status.
- Delete an item after confirming, or load six fictional items with the optional sample-data command.

## Technology and architecture

- **MongoDB and Mongoose** store items, timestamps, and an index for recent-first ordering.
- **Express and Node.js** validate JSON, handle database operations, and return consistent API responses.
- **React and Vite** render the board, form, and filters. In development, Vite proxies `/api` to Express. After a build, Express serves the frontend and API from the same origin.
- **Node’s test runner and Playwright** exercise the API and browser against MongoDB.

```mermaid
flowchart LR
    UI[React board and item editor] -->|JSON requests| API[Express API]
    API -->|Validation and queries| Model[Mongoose item model]
    Model --> DB[(MongoDB)]
```

`client/src/` contains the React code and API client. `server/` contains the Express app, data model, validation, and tests. `shared/items.js` provides the field constraints and allowed values used by the UI and API.

When an operator saves an item, the editor sends its fields to the API. Express checks the incoming types and trims text. Mongoose applies the schema and writes to MongoDB. React updates the queue and counts from the response. Reloading the page fetches the stored queue again.

## Setup

Install Node.js 22.12 or newer, npm, and a local MongoDB Community Server. A MongoDB Atlas connection string also works. For a local install, start MongoDB before starting Relay.

```sh
git clone https://github.com/OnkarXCoder/relay-handoff-board.git
cd relay-handoff-board
npm ci
```

Copy `.env.example` to `.env` and edit `MONGODB_URI` if needed. The defaults are `mongodb://127.0.0.1:27017/relay` and port `4000`. Keep credentials in `.env`, which Git ignores.

### Run in development

```sh
npm run seed   # Optional sample items
npm run dev
```

Open `http://127.0.0.1:5173`. The seed command keeps edits to existing sample items. Running it again restores any deleted samples by their original IDs.

### Run the production build locally

```sh
npm run build
npm start
```

Open `http://127.0.0.1:4000`, or the port configured in `.env`.

### Try the main workflow

1. Select **New handoff item** and enter a title, service, and next step. Set the priority to **High**.
2. Find it by service name. Open the item, add an owner, and set its status to **In progress**.
3. Reload the page and check the **In progress** filter. Then move the item to **Resolved**.
4. Open the resolved item and confirm deletion. Reload to confirm it was removed.

## API

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/health` | `200` when MongoDB is connected, `503` when unavailable |
| GET | `/api/items` | `200` with the queue in recent-first order |
| POST | `/api/items` | `201` with the created handoff |
| GET | `/api/items/:id` | `200` with a single handoff |
| PATCH | `/api/items/:id` | `200` with the updated handoff |
| DELETE | `/api/items/:id` | `204` after deletion |

`title`, `service`, and `notes` are required when creating an item. `owner` is optional. `priority` accepts `urgent`, `high`, or `normal` and defaults to `normal`. `status` accepts `open`, `in-progress`, or `resolved` and defaults to `open`. Updates can contain any nonempty subset of these fields.

Successful responses use `{ "data": ... }`, except for the empty delete response. Errors use `{ "error": { "message": "..." } }` and include field messages when applicable. Invalid input returns `400`. A valid ID that matches no item returns `404`.

## Testing

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

Both suites create and remove an isolated test database per test. They use `MONGODB_TEST_URI` if provided or fall back to `MONGODB_URI` and the local default. Use a test MongoDB account allowed to create and drop databases. Set `RELAY_BROWSER_PATH` to use an existing Chromium-compatible browser executable.

- **API integration** covers create/read/update/delete, direct MongoDB persistence, recent-first ordering after an edit, invalid inputs and IDs, database unavailability, and repeatable seeding.
- **Browser tests** cover recovery from a failed request, inline validation, search and combined filters, editing through reload, canceling and confirming deletion, and table scrolling at 300px and 390px widths.

Verified locally with Node.js 22, MongoDB 8.2, and Chromium. All five API tests and both browser tests passed.

## Known limitations

- The board is a single shared workspace designed for local use. It has no logins, roles, or multi-team isolation, so run it on a trusted machine.
- React loads the complete queue and applies filters in the browser. The design is sized for a small shift queue.
- Concurrent editors can overwrite each other’s changes. A reload retrieves the current MongoDB state.

## AI development experience

Code0 2.3.5 was used in VS Code with the local Codex provider for three read-only development reviews. Each finding was checked separately against Relay's source and tests. [Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0)

| Activity | How Code0 helped | Independent verification and outcome |
| --- | --- | --- |
| Trace item creation and validation | Code0 followed the editor's raw input through Express and Mongoose. It identified where whitespace-only required fields are rejected and how the API sends field messages back to React. | The API suite confirmed a `400` response for invalid input. The browser suite confirmed a whitespace-only title displays an inline error and the corrected item saves. |
| Strengthen queue ordering tests | Code0 found that the existing test could accept a stale `updatedAt` because it calculated the expected order from the returned timestamps. | Added a MongoDB integration test with fixed timestamps. It confirms editing the older item advances its stored timestamp and moves it to the front of `GET /api/items`. |
| Check narrow mobile layouts | Code0 identified that the 320px minimum body width made the page overflow at 300px even though the table had its own scroll container. | Reproduced the failure in Chromium, removed the body width floor, and verified that the page fits at both 300px and 390px while the queue remains horizontally scrollable. |
