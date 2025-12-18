# Zingage Integration Engineer - WellSky Take Home

This project implements `zingage-cli`, a robust, extensible CLI for interacting with various EMR systems (starting with WellSky). It demonstrates the Adapter pattern to unify disparate EMR APIs under a single clean interface for AI agents.

Short Video: https://drive.google.com/file/d/1jvAQarphMS53aZZfDDYGzRDu9VebGTnp/view?usp=sharing

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- npm

### Installation
```bash
npm install
```

### Usage
The CLI uses `tsx` to run directly.

**Global Option**: `-e, --emr <type>` (default: `wellsky`)

#### 1. Login (Interactive)
Securely log in to the EMR. Session cookies are persisted to `~/.zingage-cli/<emr>/cookies`.
```bash
npx tsx index.ts login --emr wellsky
```

#### 2. View Shift Details
Fetch shift details.
```bash
npx tsx index.ts get-bubble <bubbleId> [start] [end] -e wellsky
```
**Example:**
```bash
npx tsx index.ts get-bubble 266477302
```

#### 3. Post a Visit Note
Add a structured note to a shift. (Always uses current date).
```bash
npx tsx index.ts post-note <bubbleId> "Content" -e wellsky
```
**Example:**
```bash
npx tsx index.ts post-note 266477302 "Gen CLI Test"
```

#### 4. Delete a Note
```bash
npx tsx index.ts delete-note <noteId> -e wellsky
```

---

## 🎨 Taste & Judgment

### Responsibility Separation
- **CLI (The "Controller")**: Responsible for user interaction, config management (cookies/sessions), and selecting the right EMR. It knows *nothing* about HTTP or HTML. The `EMRHandler` interface ensures the CLI receives a valid, configured Handler.
- **Schema (`VisitNote` and `EMRHandler`)**: The unified emr interface of our system. It is purely declarative and EMR-agnostic.
- **Handlers (The "Adapters")**: The concrete implementations (e.g., `WellSkyClient` in `emrs/wellsky.ts`). They encapsulate *all* EMR-specific weirdness (CSRF tokens, hidden form fields, HTML parsing) and satisfy the interface contract.


### Encoding Assumptions for Future Engineers
Instead of comments saying "Don't break this," I encoded assumptions into code and tests:
- **Contract Testing**: `tests/wellsky.test.ts` uses network interception (nock) to freeze the exact HTTP shape (headers, body) that works today. A future engineer cannot accidentally change a header and break the integration without failing the test.
- **Type Safety**: The `VisitNote` and `EMRHandler` interface forces standardized inputs. You can't pass a raw string where a structured date is expected.
- **Fail Fast**: The Factory throws explicit errors for unsupported EMRs, preventing silent failures.
