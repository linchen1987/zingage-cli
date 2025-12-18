# Zingage Integration Engineer - WellSky Take Home

This project implements a robust, extensible CLI for interacting with the WellSky EMR system. It demonstrates how to reverse-engineer legacy EMRs, abstract away their specific eccentricities, and provide a clean interface for AI agents.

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

#### 1. Login (Interactive)
Securely log in to WellSky. Session cookies are persisted to `~/.wellsky-cli/cookies`, so you only need to do this once.
```bash
npx tsx index.ts login
```

#### 2. View Shift Details (Bubble)
Fetch shift details, including notes. Dates are optional and default to a 48-hour window surrounding "now".
```bash
npx tsx index.ts get-bubble <shiftId> [start] [end]
```
**Example:**
```bash
npx tsx index.ts get-bubble 266477302
```

#### 3. Post a Visit Note
Add a structured note to a shift.
```bash
npx tsx index.ts post-note <shiftId> <date> "Your Note Content"
```
**Example:**
```bash
npx tsx index.ts post-note 266477302 "12/18/2025" "Integration Test Note"
```

#### 4. Delete a Note
```bash
npx tsx index.ts delete-note <noteId>
```

---

## 🏗️ Abstraction & Extensibility

The core architectural goal was to decouple the "what" (business logic) from the "how" (WellSky HTTP form data).

### The `EMRHandler` Interface
To support future EMRs (AxisCare, AlayaCare) without rewriting the agent logic, I introduced a unified interface in `types.ts`:

```typescript
export interface EMRHandler {
    login(credentials: Record<string, string>): Promise<void>;
    getShiftDetails(shiftId: string, range?: { start: string, end: string }): Promise<any>;
    postVisitNote(note: VisitNote): Promise<void>;
}
```

### Canonical Data Models
Instead of passing around EMR-specific payloads, we use canonical types:
```typescript
export interface VisitNote {
    shiftId: string;
    noteContent: string;
    date: string;
    tags?: string[];
}
```
The `WellSkyClient` acts as an **Adapter**, translating this clean `VisitNote` object into the messy `application/x-www-form-urlencoded` body that WellSky expects (handling hidden fields like `carelog`, `unavailability`, `show_with_billing`).

### Adding a New EMR
To add **AxisCare**:
1.  Create `services/axiscare.ts` implementing `EMRHandler`.
2.  Implement the specific authentication and API calls for AxisCare.
3.  The downstream CLI (or Agent) remains unchanged, simply swapping the handler instance.

---

## 🎨 Taste & Judgment

### 1. Robustness over "Happy Path"
Legacy EMRs are fragile.
- **CSRF Protection**: The client automatically extracts the `csrfmiddlewaretoken` from the HTML login page and manages the `cc_csrftokenator` cookie/header for subsequent requests.
- **Header Mimicry**: `Referer` and `Origin` headers are explicitly set to satisfy Django's strict CSRF checks, preventing 403 errors.
- **HTML Parsing**: Since `getBubble` returns an HTML fragment (`bubble_html`), we use `cheerio` to robustly parse it into structured JSON, rather than relying on fragile regex.

### 2. Fixture-Based Testing
We don't just hope the API doesn't change; we verify our contract.
- **Why?**: EMRs rarely document their internal APIs.
- **How**: `tests/wellsky.test.ts` uses `nock` to intercept network requests. It validates that `postVisitNote` produces the *exact* byte-for-byte form data shape WellSky expects. This ensures that refactors don't silently break the integration.

### 3. User Experience (DevTools)
- **Interactive Login**: No `.env` files for credentials. It feels like a real CLI tool (`gh`, `stripe`).
- **Persistent Sessions**: Storing cookies in `~/.wellsky-cli/` respects standard CLI conventions and improves developer ergonomics.
- **Defaults**: `get-bubble` infers reasonable date ranges (yesterday/tomorrow) so you don't have to type extensive timestamps for quick checks.
