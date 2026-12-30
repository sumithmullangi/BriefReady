"use client";

import { Header, Icon } from "./header";
import { PrintBrief, downloadBrief } from "./brief-export";
import { applyReply, currentAnswers, matchReply, type Round } from "./replies";
import { questions, outputs, replyTaskId } from "./outputs";
import { assess } from "./rules";
import { useMemo, useEffect, useRef, useState } from "react";
import type { Review } from "./verify";

import { SaveProject, type Project } from "./projects";
type Props = { owner:string; initial?:Project; source: string; review: Review; notice: string; back: () => void };
const symbols: Record<string,string> = {
  "Earlier wording": "↶", Confirmed: "✓", Unclear: "?", Missing: "…", Excluded: "−", "You added": "✎",
};

export default function Workspace({ source, review, notice, back, owner, initial }: Props) {
  const saved=initial?.snapshot;
  const [projectName,setProjectName]=useState(initial?.row.title??"");
  const [expanded,setExpanded]=useState(false);
  const [selected, select] = useState<number | null>(null);
  const [edits, setEdits] = useState<Record<number,string>>(saved?.edits??{});
  const [editing, edit] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const [filter, filterBy] = useState("All");
  const [jump, setJump] = useState<"source" | "card" | null>(null);
  const mark = useRef<HTMLElement>(null);
  const base = useMemo(() => assess(source,review),[source,review]);
  const [tab, setTab] = useState("Review");
  const [message, setMessage] = useState<string|null>(saved?.message??null);
  const [history,setHistory]=useState<Round[]>(saved?.history??[]);
  const [reply,setReply]=useState(saved?.reply??"");
  const [approved,setApproved]=useState<string[]>(saved?.approved??[]);
  const suggestions=useMemo(()=>matchReply(base,reply,message===null && !history.length),[base,reply,message,history.length]);
  const incoming=suggestions.matches.filter(m=>approved.includes(m.topic));
  const previous=currentAnswers(history);
  const answers=currentAnswers([...history,{text:reply,answers:incoming}]);

  function nextReply() {
    if (!incoming.length) return;
    setHistory(old=>[...old,{text:reply,answers:incoming}]);
    setReply("");
    setApproved([]);
    resetCopy();
  }
  function reopenLast() {
    const last=history.at(-1);
    if(!last || reply.trim()) return;
    if(message!==null && last.answers.some(m=>m.quote!==m.value)) {
      if(!window.confirm("Reopening these numbered answers restores the original questions and clears your custom question text. Continue?")) return;
      setMessage(null);
    }
    setReply(last.text);
    setApproved(last.answers.map(m=>m.topic));
    setHistory(old=>old.slice(0,-1));
    resetCopy();
  }
  const assessment=applyReply(base,answers);
  function resetRevisedTasks(topics:string[]) {
    const affected=suggestions.matches.filter(m=>topics.includes(m.topic))
      .map(m=>replyTaskId(base,m));
    setChecked(old=>old.filter(id=>!affected.includes(id)));
    setEdits(old=>{
      const next={...old};
      for (const id of affected) delete next[id];
      return next;
    });
    resetCopy();
  }
  function changeApproval(topic:string) {
    resetRevisedTasks([topic]);
    setApproved(old=>old.includes(topic)?old.filter(t=>t!==topic):[...old,topic]);
  }
  const [checked, setChecked] = useState<number[]>(saved?.checked??[]);
  const [copied, setCopied] = useState("");
  const [fallback, setFallback] = useState("");
  const client = questions(assessment);
  const docs = outputs(assessment, edits, checked, answers);
  const copyText = tab==="Questions" ? message ?? client.message :
    tab==="Brief" ? docs.brief : docs.tasks.length ? docs.checklist : "";
  function resetCopy() { setCopied(""); setFallback(""); }
  async function copy() {
    resetCopy();
    try {
      await navigator.clipboard.writeText(copyText);
      setCopied("Copied to clipboard");
    } catch {
      setFallback(copyText);
    }
  }
  function switchTab(name:string) {
    setTab(name);
    resetCopy();
    filterBy("All");
    select(null);
  }
  const items = assessment.items.map((item, id) => ({
    ...item, id, statement: edits[id] ?? item.statement,
    status: edits[id] ? "You added" : item.status,
  }));
  const active = selected === null ? null : items[selected];
  const visible = items.filter(item => filter === "All" || item.status === filter);
  const actions = "text-sm font-semibold text-teal-800 hover:underline disabled:opacity-40";
  useEffect(() => { window.scrollTo(0,0); }, []);
  useEffect(() => {
    if (!jump) return;
    const node = jump === "source" ? mark.current : document.getElementById("point-" + selected);
    node?.focus({preventScroll:true});
    node?.scrollIntoView({block:"nearest"});
    setJump(null);
  }, [jump, selected]);

  function save(id: number, text: string) {
    const updated = {...edits};
    const original=assessment.items[id]?.statement ?? docs.tasks.find(t=>t.id===id)?.original;
    if (text === original) delete updated[id];
    else updated[id] = text;
    resetCopy(); setChecked(previous=>previous.filter(n=>n!==id));
    setEdits(updated);
    edit(null);
    filterBy("All");
    select(id<assessment.items.length?id:null);
    if (tab==="Review") setJump("card");
  }
  function leave() {
    if ((history.length || reply || editing !== null || message !== null || checked.length || Object.keys(edits).length) &&
        !window.confirm("Return to input? Any unsaved changes will be lost.")) return;
    back();
    window.scrollTo(0,0);
  }
  return <main className="desk">
    <Header>{owner && <SaveProject onSaved={setProjectName} owner={owner} initial={initial} editing={editing!==null}
      preview={[docs.brief,message??client.message].filter(Boolean).join("\n\n")}
      onReply={text=>{
        if(editing!==null || reply.trim() || approved.length)return false;
        setReply(text);
        switchTab("Client reply");
        return true;
      }}
      snapshot={{version:1,source,notice,review,edits,checked,message,reply,approved,history}}
      progress={{blockers:assessment.blockers.length,total:docs.tasks.length,completed:docs.tasks.filter(t=>t.done).length}}/>}
      <button onClick={leave} className={actions}>← Back to input</button></Header>
    <div className="desk-title">
      <h1>Request review</h1>
      <span className="mode-tag">{notice?"Rules-only review":"Gemini + rules"}</span>
    </div>
    {notice && <p role="status" className="text-sm text-slate-600">{notice} Check the wording before copying.</p>}
    <section aria-label="Readiness" className="panel readiness mt-5" data-open={assessment.blockers.length>0}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{assessment.status}</h2>
        <span className="blocker-count">{assessment.blockers.length} open {assessment.blockers.length===1?"blocker":"blockers"}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">Based on the request and approved replies. Personal edits do not resolve client decisions.</p>
      <div className="conflict-grid">{assessment.conflicts.map(conflict => <div key={conflict.title} className="mt-4 rounded-xl bg-orange-50 p-4 text-orange-950">
        <h3 className="font-semibold">Possible conflict · {conflict.title}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {conflict.evidence.map(span => <button key={span.start} disabled={editing !== null}
            className="rounded-lg border border-orange-300 bg-white px-3 py-2 text-left text-sm wrap-anywhere"
            onClick={()=>{
              switchTab("Review");
              select(items.findIndex(i=>i.start===span.start && i.end===span.end));
              setJump("source");
            }}>“{span.quote}” ↗</button>)}
        </div>
      </div>)}
      </div>
      {assessment.blockers.length>0 && <button className="mt-2 text-sm font-semibold text-teal-800 sm:hidden" aria-controls="blockers" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
        {expanded?"Hide blockers −":"Show all blockers +"}
      </button>}
      {assessment.blockers.length>0 && <ul id="blockers" data-expanded={expanded} className="mt-4 grid list-inside list-disc gap-1 text-sm text-slate-800 marker:text-orange-700 sm:grid-cols-2">
        {assessment.blockers.map(label=><li className="wrap-anywhere" key={label}>{label}</li>)}
      </ul>}
      {assessment.exclusions.length>0 && <p className="mt-4 wrap-anywhere border-t border-slate-200 pt-3 text-sm">
        <strong>Leave out of the quote until clarified</strong> · {assessment.exclusions.join(" · ")}
      </p>}
    </section>
    <nav className="desk-nav" aria-label="Review and outputs">
      {["Review","Questions","Client reply","Brief","Checklist"].map((name,index)=>
        <button key={name} aria-pressed={tab===name} disabled={editing!==null}
          className={"flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold "+(tab===name?"bg-teal-800 text-white":"hover:bg-teal-50")}
          onClick={()=>switchTab(name)}><Icon name={(["review","help","reply","document","list"] as const)[index]}/>{name}</button>)}
    </nav>
    {tab==="Client reply" && <section className="panel">
      <h2 className="text-xl font-semibold">Client reply {history.length+1}</h2>
      {history.length>0 && <div className="mt-4 rounded-xl border border-teal-900/15 bg-teal-50/50 p-4">
        <h3 className="font-semibold">Reply history</h3>
        <p className="mb-3 text-sm text-slate-600">Unsaved replies clear on refresh or return to input.</p>
        {history.map((round,index)=><details key={index} className="border-t border-teal-900/10 py-2">
          <summary className="cursor-pointer text-sm font-semibold">Reply {index+1} · {round.answers.length} approved</summary>
          <p className="my-2 whitespace-pre-wrap wrap-anywhere text-sm">{round.text}</p>
          {round.answers.map(m=><p key={m.topic} className="text-sm wrap-anywhere">
            <strong>{answers.some(a=>a.topic===m.topic && a.round===index+1)?"Current":"Replaced"}</strong> · {m.conflict??m.topic} · {m.value}
          </p>)}
        </details>)}
        {!reply.trim() && <button className={actions} onClick={reopenLast}>Reopen previous reply</button>}
      </div>}
      <p className="my-3 text-sm text-slate-600">Paste a fictional reply, one answer per line. Use full answers for follow-ups. Matching runs locally. Check each suggestion before approving it.</p>
      <textarea aria-label="Fictional client reply" rows={5} maxLength={3000}
        className="w-full rounded-xl border border-slate-300 p-4" value={reply}
        placeholder={"Launch in 15 days. No blog. 50 products. UPI. Pickup only."}
        readOnly={incoming.length>0} onChange={e=>{setReply(e.target.value);setApproved([]);}}/>
      {incoming.length>0 && <div className="mt-3 flex flex-wrap items-center gap-4">
        <button className="rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white" onClick={nextReply}>Keep approvals and add next reply</button>
        <button className={actions} onClick={()=>{resetRevisedTasks(approved);setApproved([]);}}>Undo this reply’s approvals</button>
        {incoming.length<suggestions.matches.length && <p className="w-full text-sm">Only approved answers will carry forward.</p>}
      </div>}
      <p role="status" className="my-3 font-semibold">{answers.length} current answers · {base.blockers.length} → {assessment.blockers.length} open blockers</p>
      {suggestions.matches.map(m=><div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-4" key={m.topic}>
        <div className="min-w-0 wrap-anywhere">
          <p className="text-sm text-slate-600">{m.topic}</p>
          {previous.filter(a=>a.topic===m.topic).map(a=><p key={a.topic} className="text-sm text-amber-900">
            {approved.includes(m.topic)?"Replaced":"Would replace"} reply {a.round} · “{a.value}”
          </p>)}
          <p className="font-semibold">{m.value}</p>
          <p className="text-sm">Reply quote · “{m.quote}”</p>
        </div>
        <button className="rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white" onClick={()=>changeApproval(m.topic)}>
          {approved.includes(m.topic)?"Undo":"Approve"}</button>
      </div>)}
      {suggestions.unmatched.length>0 && <p className="rounded-lg bg-amber-50 p-3 text-sm wrap-anywhere">Unmatched or conflicting answers stay open · {suggestions.unmatched.join(" · ")}</p>}
      {!history.length && message===null && base.conflicts.length>0 && <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold">Original conflict options for short replies</summary>
        <p>Use codes such as 1A only for the original question order. Use full answers for follow-ups.</p>
        {base.conflicts.slice(0,8).map((c,i)=><p key={c.title}>{c.title} · {c.evidence.map((e,j)=>(i+1)+String.fromCharCode(65+j)+" “"+e.quote+"”").join(" · ")}</p>)}
      </details>}
    </section>}
    {tab==="Client reply" ? null : tab!=="Review" ? <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{tab==="Questions"?"Client questions":tab==="Brief"?"Project brief":"Deliverables checklist"}</h2>
        <button onClick={copy} disabled={!copyText.trim() || editing!==null}
          className="rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">Copy {tab.toLowerCase()}</button>
      </div>
      {(tab==="Brief" || tab==="Checklist") && <div className="my-3 rounded-xl bg-teal-50 p-4">
        <div className="flex flex-wrap gap-3">
          <button className="example-btn" disabled={editing!==null} onClick={()=>window.print()}>Print / Save PDF</button>
          <button className={actions} disabled={editing!==null} onClick={()=>downloadBrief(projectName,docs)}>Download text</button>
        </div>
        <p className="mt-2 text-sm">Both exports include the current brief and checklist. For a PDF, choose Save as PDF in the print dialog.</p>
      </div>}
      <div role="status" className="mt-2 text-sm font-medium text-teal-800">{copied}</div>
      {fallback && <label>Clipboard unavailable. Select and copy this text manually.
        <textarea autoFocus readOnly onFocus={e=>e.target.select()} className="w-full rounded-lg border p-3" rows={6} value={fallback}/>
      </label>}
      {tab==="Questions" ? <>
        <p className="my-3 text-sm text-slate-600">Conflicts and blockers come first. Edit the message before copying. Nothing is sent automatically.</p>
        <textarea readOnly={incoming.some(m=>m.quote!==m.value)} aria-label="Client message" rows={16} className="w-full rounded-xl border border-slate-300 p-4 leading-7"
          value={message ?? client.message} placeholder="No questions generated. Add a message if needed."
          onChange={e=>{resetCopy();setMessage(e.target.value);}} />
        {incoming.some(m=>m.quote!==m.value) && <p>Undo short reply approvals before editing question wording.</p>}
        {message!==null && answers.length>0 && <p>Custom message retained. Restore suggestions to remove resolved questions.</p>}
        {message!==null && <button className={actions} onClick={()=>{resetCopy();setMessage(null);}}>Restore suggested message</button>}
        {client.remaining.length>0 && <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold">Follow-up questions ({client.remaining.length}) · outside this message</summary>
          {client.remaining.map(q=><p key={q} className="mt-2">{q}</p>)}</details>}
      </> : <>
        {tab==="Checklist" ? <div className="mb-4 text-sm text-slate-600">
          <p>Approved scope changes update this list. Replacing an answer resets that task’s wording and completion. Reply task edits stay on this checklist.</p>
          {docs.tasks.length>0 && <p className="mt-3 font-semibold text-teal-900" role="status">{docs.tasks.filter(t=>t.done).length} of {docs.tasks.length} complete</p>}
        </div> : <p className="mb-4 text-sm text-slate-600">Personal changes stay labelled “You added”.</p>}
        {tab==="Brief" && docs.answerLines.map(line=><p key={line} className="mb-2 rounded-lg bg-teal-50 p-3 wrap-anywhere">{line}</p>)}
        {tab==="Checklist" && !docs.tasks.length && <p>No confirmed deliverables, features or responsibilities yet.</p>}
        {(tab==="Brief"?docs.rows:docs.tasks).map(row=><div key={row.id} className="flex items-start gap-3 border-t border-slate-200 py-4">
          {tab==="Checklist" && <input type="checkbox" className="mt-1 size-5 shrink-0 accent-teal-800"
            aria-label={"Complete "+row.text} checked={row.done} disabled={editing!==null} onChange={()=>{
              resetCopy();setChecked(row.done?checked.filter(n=>n!==row.id):[...checked,row.id]);
            }}/>}
          <div className="min-w-0 flex-1 wrap-anywhere">
            <span className="badge text-xs" data-status={items[row.id]?.status ?? (row.changed?"You added":"Confirmed")}>{row.label}</span>
            {editing===row.id ? <form className="mt-2" onSubmit={e=>{e.preventDefault();if(value.trim())save(row.id,value.trim());}}>
              <textarea aria-label="Your wording" className="w-full rounded-lg border p-3" autoFocus value={value} onChange={e=>setValue(e.target.value)} />
              <button className={actions} disabled={!value.trim()}>Save</button>
              <button type="button" className={"ml-4 "+actions} onClick={()=>edit(null)}>Cancel</button>
            </form> : <p className={"mt-2 font-semibold "+(row.done && tab==="Checklist"?"line-through":"")}>{row.text}</p>}
            {row.quote && (row.changed || row.quote!==row.text) && <p className="mt-1 text-sm text-slate-600">{row.changed?"Original context only · ":""}{row.origin && row.origin+" · "}“{row.quote}”</p>}
            {row.origin && row.changed && editing===null && <button className={actions} onClick={()=>save(row.id,row.original)}>Restore approved wording</button>}
          </div>
          {editing===null && <button className={actions} aria-label={"Edit "+row.text} onClick={()=>{resetCopy();edit(row.id);setValue(row.text);}}>Edit</button>}
        </div>)}
      </>}
    </section> : <>
    <div className="my-6 flex flex-wrap gap-2" aria-label="Filter findings" role="group">
      {["All", ...Object.keys(symbols)].map(name => {
        const count = name === "All" ? items.length : items.filter(i => i.status === name).length;
        if (!count && name !== "All") return null;
        return <button key={name} disabled={editing !== null} aria-pressed={filter === name}
          onClick={() => {filterBy(name); select(null);}}
          className="filter rounded-full border border-teal-900/20 bg-white px-3 py-2 text-sm font-medium">
          {name} <span className="ml-1 tabular-nums">{count}</span>
        </button>;
      })}
    </div>
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
      <aside className="panel md:sticky md:top-24">
        <h2 className="font-semibold">Original request</h2>
        <div className="mt-1 text-sm text-slate-600">Select a quote to highlight its source.</div>
        <p className="my-4 max-h-[42vh] overflow-auto whitespace-pre-wrap wrap-anywhere text-[17px] leading-8 md:max-h-[56vh]">
          {active && active.start !== null && active.end !== null ? <>
            {source.slice(0,active.start)}<mark ref={mark} tabIndex={-1}
              className="rounded bg-amber-200 text-slate-950">{source.slice(active.start,active.end)}</mark>{source.slice(active.end)}
          </> : source}
        </p>
        <div className="border-t border-slate-200 pt-4 text-sm text-slate-600">
          {active && active.start !== null ?
            <button className={actions} onClick={() => setJump("card")}>Return to point {active.id + 1} →</button> :
            "The original stays unchanged when you edit a point."}
        </div>
      </aside>
      <section aria-label="Review points" className="grid min-w-0 gap-3">
        {review.rejected > 0 && <p role="status" className="rounded-xl bg-amber-50 p-4 text-amber-900">
          Hidden suggestions with unmatched quotes: {review.rejected}. Check the original for omissions.</p>}
        {!items.length && <p>No usable points found. Return to the input and try again.</p>}
        {visible.map(item => <article key={item.id} id={"point-" + item.id} tabIndex={-1}
          className={"panel wrap-anywhere " + (selected === item.id ? "selected" : "")}>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="badge" data-status={item.status}>{symbols[item.status]} {item.status}</span>
            <span>{item.category}</span>
            {editing !== item.id && <button className={"ml-auto " + actions} disabled={editing !== null}
              aria-label={"Edit point " + (item.id+1)}
              onClick={() => { edit(item.id); setValue(item.statement); select(item.id); }}>Edit</button>}
          </div>
          {editing === item.id ? <form className="mt-3" onSubmit={event => {
            event.preventDefault();
            if (value.trim()) save(item.id,value.trim());
          }}>
            <label className="text-sm">Your wording
              <textarea autoFocus rows={2} className="mt-2 w-full rounded-lg border border-slate-400 p-3 text-base"
                value={value} onChange={e=>setValue(e.target.value)}
                onKeyDown={e=>{if(e.key==="Escape") edit(null);}} />
            </label>
            <p className="text-sm text-slate-600">Changes are labelled “You added” and included when you save a project.</p>
            <div className="mt-3 flex gap-4">
              <button disabled={!value.trim()} className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Save</button>
              <button type="button" className={actions} onClick={()=>edit(null)}>Cancel</button>
            </div>
          </form> : <h3 className="mt-3 text-lg font-semibold">{item.statement}</h3>}
          {edits[item.id] && editing !== item.id &&
            <button className={actions} disabled={editing !== null} onClick={() => save(item.id,assessment.items[item.id].statement)}>Restore original</button>}
          {item.start !== null ?
            <button className="trace" onClick={()=>{select(item.id);setJump("source");}}>
              <span className="block text-xs font-semibold">{edits[item.id] ? "Original context only" : "Show in request"} ↗</span>
              <span className="whitespace-pre-wrap">“{item.quote}”</span>
            </button> :
            <p className="mt-3 text-sm text-slate-600">{item.reason} {item.quote}</p>}
        </article>)}
      </section>
    </div>
    </>}
    {(tab==="Brief" || tab==="Checklist") && <PrintBrief name={projectName} docs={docs}
      status={assessment.status} blockers={assessment.blockers} exclusions={assessment.exclusions}/>}
  </main>;
}
