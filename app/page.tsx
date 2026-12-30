"use client";

import { useState } from "react";
import Workspace from "./workspace";
import { localReview } from "./local-review";
import type { Review } from "./verify";

const sample = "I need a modern website for my pottery studio ASAP. Show my classes and prices. I'll supply the photos. No online payments for now. Maybe add booking later.";
const limit = 6000;

export default function Home() {
  const [request, setRequest] = useState("");
  const [synthetic, setSynthetic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Review>();
  const [notice, setNotice] = useState("");

  function change(text: string) {
    setRequest(text);
    setSynthetic(false);
    setDraft(undefined);
    setNotice("");
  }

  function useRules(reason: string) {
    setNotice(reason);
    setDraft(localReview(request));
  }

  async function analyse() {
    setBusy(true);
    setNotice("");
    setDraft(undefined);
    try {
      const response = await fetch("/api/analyse", {
        signal: AbortSignal.timeout(65000),
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ text: request, synthetic }),
      });
      const data = await response.json();
      if (response.ok && Array.isArray(data?.items) && data.items.length) setDraft(data);
      else useRules(response.status===429 ? "Request limit reached." :
        response.ok ? "No usable AI results." : "AI analysis unavailable.");
    } catch {
      useRules("The AI request failed or timed out.");
    } finally {
      setBusy(false);
    }
  }
  if (draft) return <Workspace source={request} review={draft} notice={notice} back={() => setDraft(undefined)} />;
  return (
    <main className="mx-auto max-w-4xl px-5 pb-12 sm:px-10">
      <header className="flex items-center justify-between border-b border-teal-900/15 py-6">
        <div className="flex items-center gap-3 text-xl font-bold tracking-tight">
          <span aria-hidden="true" className="rounded-lg bg-teal-800 px-2.5 py-1 text-white">✓</span>
          BriefReady
        </div>
        <span className="text-sm text-teal-900">Local preview</span>
      </header>
      <h1 className="mt-14 text-4xl font-semibold tracking-tight sm:text-5xl">Review a project request</h1>
      <p className="mt-4 text-lg text-slate-600">Start with the exact message. Keep vague wording and conflicting details intact.</p>
      <section className="mt-8 rounded-2xl border border-teal-900/15 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="request" className="font-semibold">Original request</label>
          {request.length === 0 ? (
            <button className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900"
              onClick={() => change(sample)}>Try an example</button>
          ) : (
            <button disabled={busy} className="px-3 py-2 text-sm underline" onClick={() => change("")}>Clear</button>
          )}
        </div>
        <textarea id="request" aria-describedby="notice count" maxLength={limit}
          className="mt-4 min-h-60 w-full resize-y rounded-xl border border-slate-300 p-4 leading-7 placeholder:text-slate-500"
          placeholder="Paste a fictional email or chat message here…"
          disabled={busy} value={request} onChange={event => change(event.target.value)} />
        <div className="mt-3 flex flex-wrap justify-between gap-3 text-sm text-slate-600">
          <p id="notice">Use fictional text only. AI analysis sends it to Google Gemini.</p>
          <span id="count" className="tabular-nums">{request.length} / {limit}</span>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-teal-800" disabled={busy}
              checked={synthetic} onChange={event => setSynthetic(event.target.checked)} />
            This request is fictional.
          </label>
          <div className="flex flex-wrap gap-2">
          <button disabled={busy || !synthetic || !request.trim()}
            onClick={() => useRules("You chose local analysis. No text was sent for this review.")}
            className="rounded-lg border border-teal-800 px-4 py-3 font-semibold text-teal-900 disabled:opacity-50">
            Use rules only
          </button>
          <button disabled={busy || !synthetic || !request.trim()} onClick={analyse}
            className="rounded-lg bg-teal-800 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? "Analysing…" : "Analyse request"}
          </button>
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-600">Rules run in this tab. If Gemini fails, the review switches to rules automatically.</p>
      </section>
    </main>
  );
}
