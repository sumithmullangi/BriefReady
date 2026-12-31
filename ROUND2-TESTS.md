# BriefReady Round 2 test record

The tests used fictional inputs in a local production build. They are engineering checks, not user interviews or proof of a public deployment.

## Reproduction

Run `npm run check`, `node --test tests/*.mjs` and `npm run build` with Node 24. Serve the build with `npm run start -- --hostname 127.0.0.1 --port 3120`. Run the five scripts under tests with the .cjs extension individually with Node, Playwright and Microsoft Edge. The account suite expects Supabase configuration and intercepts its calls. See README.md for the simulated setup.

## Scenarios

- Verify quotes and offsets in English and Hinglish, flag vague or contradictory wording, preserve exclusions and keep edits separate from client evidence.
- Check the request limit, consent reset, duplicate click protection, malformed AI output, simulated network failure and rate limiting. Confirm local fallback preserves the original request.
- Correct a deadline, replace a product count, undo a reply, and confirm independent task completion survives. Check clipboard fallback and source quotes.
- Test simulated sign-in, project save and reopen, anonymous clarification, approval, revoked links, stale saves, restoring versions, deletion and sign-out during analysis.
- Check keyboard and mobile layouts, accent changes and reduced motion. The new input stress test runs at 320, 768 and 1366 CSS pixels.

## Defects corrected

Two catalogue sizes could both appear as confirmed tasks. They now require a decision. Conflicting page counts no longer create a second missing page-count question. Repeated quantities can be clarified. The matcher recognises grouped thousands and holds back tentative comma-separated replies. Zero quantities and impossible named-month dates require correction. A malformed success response now triggers local fallback. Browser checks now follow the single-answer review and board interfaces.

## Live checks and limits

A live fictional Gemini request returned HTTP 200 and distinguished an excluded blog from an unresolved payment choice. The default network reset Supabase connections. With temporary browser-only DNS resolution, auth settings and a read-only invalid review link returned HTTP 200 and the invalid link displayed the expected message. No system DNS settings changed. Authenticated database operations for this run were simulated. Verify them from the deployed site on a second network before submission. No concurrent-user capacity or uptime claim is made.
