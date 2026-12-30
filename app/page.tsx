"use client";

import { connect } from "./account";
import { Projects, type Project } from "./projects";
import { useState, useEffect, useRef } from "react";
import { Header, Icon } from "./header";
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

  const [owner,setOwner]=useState("");
  const lastOwner=useRef("");
  const pending=useRef<AbortController|null>(null);
  const [project,setProject]=useState<Project>();
  useEffect(()=>{
    const sub=connect()?.auth.onAuthStateChange((_,session)=>{
      const id=session?.user.id??"";
      if(lastOwner.current && lastOwner.current!==id){
        pending.current?.abort();
        setProject(undefined);
        setDraft(undefined);
        setRequest("");
        setSynthetic(false);
        setNotice("");
      }
      lastOwner.current=id;
      setOwner(id);
    });
    return ()=>{pending.current?.abort();sub?.data.subscription.unsubscribe();};
  },[]);
  function open(saved:Project){
    if(request.trim() && !window.confirm("Replace the current input with this saved project?")) return;
    setProject(saved);
    setRequest(saved.snapshot.source);
    setNotice(saved.snapshot.notice);
    setSynthetic(false);
    setDraft(saved.snapshot.review);
  }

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
    const controller=new AbortController();
    pending.current=controller;
    setBusy(true);
    setNotice("");
    setDraft(undefined);
    try {
      const response = await fetch("/api/analyse", {
        signal: AbortSignal.any([controller.signal,AbortSignal.timeout(65000)]),
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ text: request, synthetic }),
      });
      const data = await response.json();
      if(controller.signal.aborted)return;
      if (response.ok && Array.isArray(data?.items) && data.items.length) setDraft(data);
      else useRules(response.status===429 ? "Request limit reached." :
        response.ok ? "No usable AI results." : response.status===502 && typeof data?.error==="string" ?
          data.error : "AI analysis unavailable.");
    } catch {
      if(!controller.signal.aborted)useRules("The AI request failed or timed out.");
    } finally {
      pending.current=null;
      setBusy(false);
    }
  }
  if (draft) return <Workspace owner={owner} initial={project} source={request} review={draft} notice={notice} back={() => {setDraft(undefined);setProject(undefined);}} />;
  return (
    <main className="entry">
      <Header projects={owner && !busy ? <Projects key={owner} owner={owner} open={open}/> : null}/>
      <div className="intro-grid">
        <section className="intro">
          <p className="eyebrow">Project brief builder</p>
          <h1>From a client message to a <em>clear brief.</em></h1>
          <p className="lede">See what’s agreed, spot missing details and draft the questions to ask before you quote.</p>
          <div className="example-note">
            <div className="example-title"><Icon name="chat"/>Example request</div>
            <p>“I need a <mark>modern</mark> website. My budget is <strong>₹25,000</strong>.”</p>
            <div className="keys"><span>Budget confirmed</span><span>Style unclear</span><span>Deadline missing</span></div>
          </div>
        </section>
        <section className="sheet" aria-label="New brief">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="request" className="font-semibold text-lg">Original request</label>
            {request.length===0 ?
              <button className="example-btn" onClick={()=>change(sample)}>Try an example</button> :
              <button disabled={busy} className="example-btn" onClick={()=>change("")}>Clear</button>}
          </div>
          <div className="editor">
            <textarea id="request" aria-describedby="notice count" maxLength={limit}
              placeholder="Paste a fictional email or chat message here…"
              disabled={busy} value={request} onChange={event=>change(event.target.value)}/>
            <div className="editor-meta"><span>English or Hinglish</span><span id="count">{request.length.toLocaleString("en-US")} / 6,000</span></div>
          </div>
          <label className="consent">
            <input type="checkbox" disabled={busy} checked={synthetic} onChange={event=>setSynthetic(event.target.checked)}/>
            This request is fictional.
          </label>
          <div className="modes">
            <button disabled={busy || !synthetic || !request.trim()} onClick={analyse} className="primary">
              {busy ? "Analysing…" : "Analyse request"}<Icon name="arrow"/>
            </button>
            <button disabled={busy || !synthetic || !request.trim()}
              onClick={()=>useRules("You chose local analysis. No text was sent for this review.")}
              className="secondary">Use rules only</button>
          </div>
          <p id="notice" className="privacy"><Icon name="lock"/><span>AI analysis sends text to Google Gemini. Rules run in this tab and take over if AI fails. Never paste real client data.</span></p>
          {busy && <p role="status" className="mt-3 text-sm">Waiting for Gemini. This can take up to a minute.</p>}
        </section>
      </div>
      <footer className="entry-foot">Save a project when signed in or copy your work before refreshing.</footer>
    </main>
  );
}
