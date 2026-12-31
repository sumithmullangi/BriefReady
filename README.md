# BriefReady

BriefReady turns a fictional client message into an editable project brief and checklist. Review quoted evidence, resolve conflicting requirements and see which decisions still block a quote.

## Try the guest workflow

1. Select **Try an example** and confirm the request is fictional.
2. Choose **Use rules only** for local analysis or **Analyse request** for Gemini with local fallback.
3. In **Review**, select a highlighted phrase to trace it to a requirement.
4. Open **Questions** to edit the clarification message. In **Client reply**, enter full answers one per line and approve the matches you trust.
5. Open **Brief** and **Checklist** to edit, copy, download or print the results.

Guest work clears on refresh. Optional accounts support version history, private saves and single-response review links. Anyone with a review link can read the shared snapshot. Use fictional data only.

## Setup and checks

See [Round 2 testing notes](ROUND2-TESTS.md) for the regression suite. For Vercel, use the Next.js preset and configure the production environment before building. Keep `GEMINI_API_KEY` server-side. The optional cloud features use `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Apply the SQL migrations in order to a new Supabase project and configure its authentication URLs for your deployment.

Solo hackathon project. Step 3 sends fictional examples to Gemini 3.1 Flash-Lite via a Next.js POST route. Use only a free-tier project. Set GEMINI_API_KEY in .env.local before starting the server. No automatic project saves or application request logging. Google may process and retain free-tier content.

Run with Node.js 24 and npm. Use npm ci, then npm run dev. Verify with npm run check and npm run build.

## Decisions and disclosures

### Sketch landing page

The L1 design uses shared colours, type, buttons and dialogs in `app/globals.css`. The request form, example notebook and reduced-motion behaviour live in `app/landing.css`. Codex assisted with the design explorations, implementation, original animated chat-to-brief SVG and browser tests. No UI template or animation library was added.

The accent picker saves a hex colour in browser storage under `briefready.accent`. The illustration uses the same action colour as the buttons. Reset restores cobalt and removes the saved preference. Run `node tests/accent.cjs` with Playwright and Edge against the local app on port 3120.

The three variable fonts are served locally with `next/font/local`. The Latin WOFF2 files came from Fontsource packages `@fontsource-variable/dm-sans` 6.0.2, `@fontsource-variable/bricolage-grotesque` 6.0.3 and `@fontsource-variable/caveat` 6.0.2. Each font's SIL Open Font License is included in `app/fonts`.

The notebook uses the same local rules, quote verification, question generation, reply matching and output functions as a real review. It reads only a fixed fictional pottery request and reply. Its approvals and ticks stay in the example. **Try an example** fills the main editor with the fictional request. The user still confirms the text is fictional and chooses an analysis mode.

With the app on port 3120, run `node tests/landing.cjs` using Playwright and Edge. The test rejects external and API requests, checks five viewport widths and verifies that the example cannot resolve blockers or complete tasks in a new review.

### Core workflow

Next.js App Router replaces the solo proposal's Vite setup to keep React and the server-side Gemini route in one deployment. Tailwind CSS handles layout. React state holds the request while the page is open. The example is fictional.

OpenAI ChatGPT/Codex assisted with planning, wrote the initial UI and configuration, and ran local checks. The longer planning document credits Claude for proposal assistance. No previous product source or starter template was imported. Next.js generated the initial TypeScript configuration. Strict checking was enabled afterwards. See package.json and package-lock.json for dependencies and versions.

Codex also wrote the Gemini REST integration, draft UI and tests. Zod 4 generates the JSON schema and checks the response. Codex added exact quote checks and tests. Run node tests/verify.mjs. The server checks original offsets before confirming candidates. Basic uncertainty checks are conservative and do not prove semantic correctness. The five-second cooldown is per server process and is not a distributed rate limit. Run node tests/analyse.mjs for offline tests. A live test with the fictional pottery sample returned HTTP 200 and seven unverified items. Deployment remains pending.




## Step 4 review workspace

Codex wrote the review UI and browser tests. Select a quote to highlight its exact range in the immutable request. Missing or repeated phrases have no unique highlight. Changing a statement marks it as You added and keeps the quote only as original context. Restore original removes the local edit. Returning to the input discards the review. Refreshing loses unsaved changes.

Run node tests/verify.mjs and node tests/analyse.mjs for offline checks. The optional tests/workspace.cjs script uses Playwright and Edge with a simulated API response at widths 1100 and 375. It expects npm run dev -- --hostname 127.0.0.1 --port 3120 and Playwright available to Node. Testing used the bundled Playwright installation outside the app dependencies. No live AI call is made by these tests.

## Step 5 readiness

Codex added app/rules.ts and tests/rules.mjs. Run node tests/rules.mjs. The browser applies a general checklist and extra web and store checks to the original request and verified response. No additional model call is needed. Missing scope decisions, suspected conflicts and rejected quotes block quoting. Other unresolved items are listed as exclusions. With neither, the screen reports Ready to start. Personal edits cannot clear blockers.

These are English pattern checks for selected deadline, budget, page count and feature phrases. Different milestones or prices can trigger a false conflict. Unrecognised wording and omitted extractions can produce false gaps or miss decisions. Review the source before relying on a status.

## Step 6 outputs

Codex added app/outputs.ts, updated the workspace and corrected duplicate missing deadlines when launch dates conflict. Questions use fixed wording for common topics, put competing statements first and limit the initial message to eight questions. Follow-ups are separate. The brief and checklist share review edits. The checklist starts from verified deliverables, features and responsibilities. Edits keep their personal label and reset completion for that row. The copy buttons use the browser clipboard with a manual selection fallback. Nothing is sent automatically.

Run node tests/outputs.mjs. The workspace tests use a simulated clipboard to test copied text and permission denial without modifying the system clipboard.

## Step 7 local fallback

Codex added app/local-review.ts, input controls, the limited-mode notice and tests. Use rules only runs in the loaded browser tab without calling the analysis API. Analyse request tries Gemini first and falls back locally on quota, timeout, unavailable service or unusable output. A failed AI request may already have reached Google. Both paths use the same verifier, assessment and editable outputs. Basic English patterns cover common web requests, dates and amounts. They can miss details. Loading the site still requires access to its server.

Run node tests/local-review.mjs. The browser tests also simulate rate limiting and lost connectivity, check zero analysis calls for manual local mode and check marked task copying with a simulated clipboard and manual copy fallback.

## Step 8 reply matching and language checks

The Client reply tab runs in browser memory. Paste one fictional answer per line. It matches supported whole phrases to open topics. Only approved matches change readiness, remove resolved questions and appear in the brief as Client answered with the reply quote. Undo restores the original evidence. The original request is never overwritten. Approved scope decisions update the checklist. Check the resulting scope manually.

Use short codes such as 1A only for conflict options in the original, unedited question order. For subsequent conversations use full phrases. Select Keep approvals and add next reply to retain a message and start another. For a supported topic, approving a replacement updates the brief and preserves the earlier quote in history. Undo restores the previous answer. Reopen the previous reply from an empty reply box to work backwards. Unsaved history clears on reload or return to input. Codex added multi-reply support and synthetic tests for approval, revision and undo. Matching is limited to common patterns and may miss complex or contradictory replies. Edited question messages are retained until restored.

Codex helped implement and test English and Romanised Hindi phrases such as blog nahi chahiye, shayad, baad mein, 15 din mein and photos main dunga. This is partial coverage. Run node tests/replies.mjs for synthetic cases. In the rules-only store example, approving Launch in 15 days. No blog. 50 products. UPI. Pickup only. reduced eight blockers to three. This is a synthetic functional test, not a user study.

## Step 10 checklist updates

Approved replies add supported delivery tasks, client responsibilities and acceptance checks. Budget and deadline remain in the brief. A payment method replaces a generic online payment task. Replacing or undoing a reply resets the affected task and any custom wording on that task. Other checkmarks stay in place. Reply task edits apply only to the checklist and carry the You added label. Codex assisted with implementation and synthetic tests in tests/replies.mjs and tests/workspace.cjs.

## Step 11 interface

Codex designed and implemented the responsive input form, source example, keyboard-accessible help dialog, review navigation and mobile blocker list. The interface uses local system fonts and inline SVG icons. The desktop and phone workflow tests use simulated responses and include help, sample loading, clearing and mobile disclosure controls.

## Optional Supabase authentication

Codex added account controls using @supabase/supabase-js 2.121.0. Guest analysis requires no account. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local with the hosted project URL and sb_publishable_ key only. Never use a secret or service role key. Restart the dev server after configuration. Allow http://127.0.0.1:3120/ as a local redirect URL in Supabase Auth. For production configure the exact deployed URL and rebuild. Use the same browser to open confirmation and password reset links for PKCE.

Google login is opt-in. Configure the Google provider in Supabase and its callback in Google Cloud before setting NEXT_PUBLIC_GOOGLE_AUTH=true. Supabase verifies the session and enforces project access in PostgreSQL. Project content is saved only on explicit confirmation. The SDK persists the login session in this browser.

tests/account.cjs uses a fresh headless Edge session against the local build on port 3120. Playwright intercepts Supabase requests and blocks other HTTPS requests in both browser contexts. It uses fictional account data. For an isolated build, configure https://briefreadytest.supabase.co and sb_publishable_mock. Simulated sign-up, reset request, password sign-in, profile and logout passed. The developer reported a successful live email signup, refresh and sign-out/sign-in test. Google login remains unverified.

## Private projects

Codex added app/projects.tsx, the database migration, workspace integration and simulated browser tests. For a fresh Supabase project apply supabase/migrations/20261230141500_projects.sql once through the SQL editor. The original BriefReady instance already has this migration. Row-level security checks the authenticated owner for reads and writes. No service role key is required.

Use only fictional examples. Sign in before reviewing. Save project opens a confirmation dialog. Save to cloud stores the source, review, questions, edits, replies including unapproved drafts, approvals and checklist state in Supabase. The database caps each snapshot at 512 KiB. Only explicit saves persist changes. Open My projects from the input page to resume or permanently delete a save. Reopening validates the snapshot and quote evidence and regenerates outputs locally. Updates and deletes check the revision to avoid overwriting newer changes. Use Save a copy if an update conflicts.

The account test simulates storage, cancellation, restoring answers and tasks after refresh, updates, stale revisions and deletion. A separate rolled-back SQL check in Supabase returned one visible synthetic row for the owner, zero for another identity and no guest read privilege. Test the full live flow separately.

## Local exports

Codex added app/brief-export.tsx, print styles and workflow tests. In Brief or Checklist choose Print / Save PDF and select a local PDF destination in the browser, or use Download text for a UTF-8 file. Both use the current review and checklist, including unsaved changes after finishing edits. Export requires no API, additional library or database write. Review the contents before sharing. Browser print support and default headers vary. The automated Edge test checks the print action, renders a PDF with print styles and verifies text downloads at desktop and phone widths. It does not operate the native print dialog.

## Optional client review

Codex added app/share.tsx, app/review/page.tsx, workspace integration, review link policies and two-browser tests. Apply supabase/migrations/20261230143500_review_links.sql after the project migration in a new installation. Both are applied in the original Supabase project. Keep brief_private outside the exposed API schemas.

Open a saved project and select Client review. Preview the title, brief and questions, including any personal edits and quoted evidence. Creating the link stores that exact text. It omits the full project snapshot, unapproved replies and checklist state. No email is sent. Use synthetic data. The owner can refresh status, import an answer for manual matching or revoke access. Updating a project invalidates its link. Retire the inactive link before creating a replacement. Responses stay associated with their original versions until project deletion.

The random link token travels in the URL fragment and a Supabase RPC request body. Anyone with the URL can read the preview and submit one response during seven days unless revoked or superseded. Do not publish links or paste them into logs. Anonymous responses are unverified feedback, unsuitable for identity verification or a contractual signature. The database checks the saved blocker count and locks the response row before recording approval. A response never changes the private project automatically. Revocation prevents future access through the link but cannot recall copies. Localhost links work on the host computer only. For remote testing create links from the deployed HTTPS site.

## Version history

Codex added app/history.tsx, the My projects controls, database trigger and browser tests. Apply supabase/migrations/20261230154000_versions.sql after the project and review migrations. The original project already has this migration.

Each explicit update archives the previous full save in the same database transaction. A new project starts with version 1. Existing projects begin at the latest version available when history was enabled. Earlier shared texts can still be read but cannot restore a full workspace. Only the owner can read archived snapshots. Deleting a project removes its history and review records. Retaining each snapshot consumes database storage.

Choose My projects → History to compare two saves. The app validates snapshots and renders their content with current matching rules. The shared copies section shows the actual text shared at the time. Restore checks the current revision and saves the selected state as a new version. This closes the old link. Approvals stay on their original versions.

Tests in tests/account.cjs cover comparison, cancellation, stale updates, restoring tasks and version-specific approval display with simulated storage. A rolled-back Supabase test verified archiving, restoration and access boundaries. The developer's live Project 1 was inspected without changing it.

## Analysis reliability

Codex updated the analysis route, fresh review checks, local patterns and tests. The server joins non-thought Gemini text parts, validates the structured draft, uses source wording for evidenced items and supplements omitted non-overlapping local findings. Unmatched evidence still counts against readiness in partial results. A wholly unsupported or missing-only draft triggers the local fallback. Fresh reviews flag questions, alternative choices and conditional wording. These checks are conservative heuristics and can flag unrelated terms in the same clause. The app still needs human review. Existing saved projects retain their evidence and indexes.

Test with node tests/analyse.mjs and node tests/local-review.mjs. A live fictional request initially returned HTTP 502 and a retry succeeded. The retry revealed a clipped acceptance condition. A simulated regression test verifies the correction. No new dependency or model was added.

## Privacy checks before deployment

Codex added streamed request size enforcement (40,000 bytes), Fetch Metadata checks, no-referrer metadata, sign-out cancellation, Vercel header configuration and tests. The API accepts same-origin browser requests. Fetch Metadata can be absent and is not authentication. Synthetic-data confirmation relies on the user. The five-second cooldown is process-local and cannot enforce a project-wide quota across serverless instances. Canceling the browser request cannot recall text already sent to Google.

Run npm run check, npm run build, npm audit --omit=dev and the Node tests in tests/*.mjs, including privacy.mjs. The simulated account test covers sign-out while a review is pending. The 1100 and 375 pixel workflow tests use synthetic examples. Check the deployed headers on both / and /review after deployment. Browser sharing links remain bearer credentials. Keep links and screenshots containing them private.
