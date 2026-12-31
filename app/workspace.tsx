"use client";

import "./dashboard.css";
import "./board.css";
import "./dialogue.css";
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
  const completed=docs.tasks.filter(t=>t.done).length;
  const percent=docs.tasks.length?Math.round(100*completed/docs.tasks.length):0;
  const inScope=(row:typeof docs.rows[number])=>assessment.items[row.id].status==="Confirmed";
  const columns=tab==="Checklist"?[
    {name:"To do",rows:docs.tasks.filter(t=>!t.done),empty:"No pending tasks."},
    {name:"Complete",rows:docs.tasks.filter(t=>t.done),empty:"Tick a task to move it here."},
  ]:[
    {name:"Original request",rows:docs.rows.filter(inScope),empty:"No confirmed points yet."},
    {name:assessment.blockers.length?"Open & excluded":"Outside scope",rows:docs.rows.filter(r=>!inScope(r)),empty:"No exclusions or pending decisions."},
  ];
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
    if (name!==tab) window.scrollTo(0,0);
    setTab(name);setPos(0);show(false);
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

  const remaining = assessment.blockers.length;
  function jumpTo(id: number, where: "source" | "card" = "source") {
    if (id < 0 || editing !== null) return;
    if (tab !== "Review") switchTab("Review");
    if (!visible.some(item => item.id === id)) filterBy("All");
    select(id);
    setJump(where);
  }

  // Always give the selected evidence priority if two verified spans overlap.
  const spans = items.filter(item => {
    if (item.start === null || item.end === null) return false;
    return active?.start == null || active.end == null || item.id === selected ||
      item.end <= active.start || item.start >= active.end;
  }).sort((a,b) => (a.start ?? 0) - (b.start ?? 0));
  const segments = [];
  let cursor = 0;
  for (const item of spans) {
    const {start, end, id, status} = item;
    if (start === null || end === null || start < cursor || end <= start) continue;
    segments.push(source.slice(cursor, start));
    segments.push(
      <mark key={id} data-status={status} data-on={id === selected}
        ref={id === selected ? mark : null} role="button" tabIndex={editing === null ? 0 : -1}
        aria-disabled={editing !== null} title={status + " · " + item.category}
        aria-label={status + " · Go to point " + (id+1) + " · " + item.quote}
        onClick={() => jumpTo(id, "card")}
        onKeyDown={event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            jumpTo(id, "card");
          }
        }}>{source.slice(start, end)}</mark>
    );
    cursor = end;
  }
  segments.push(source.slice(cursor));
  const original = <aside className="source">
    <div className="source-head">
      <h2><Icon name="chat"/> Original request</h2>
      <div className="source-key"><span>Confirmed</span><span>Unclear</span><span>Excluded</span></div>
    </div>
    <p>{segments}</p>
    <footer>{active?.start != null ?
      <button disabled={editing !== null} onClick={() => jumpTo(active.id,"card")}>Return to point {active.id+1} →</button> :
      "Select highlighted text to find the matching point."}</footer>
  </aside>;
  const conflictList=assessment.conflicts.map(conflict=><div className="conflict" key={conflict.title}>
    <strong>{conflict.title} conflict</strong>
    <div>{conflict.evidence.map(span=><button key={span.start} disabled={editing!==null} onClick={()=>jumpTo(items.findIndex(i=>i.start===span.start&&i.end===span.end))}>“{span.quote}” ↗</button>)}</div>
  </div>);
  const status=<section aria-label="Readiness" className="ready" data-done={!remaining}>
    <div className="ready-head">
     <span className="indicator">{remaining?'!':'✓'}</span>
     <div><h2>{assessment.status}</h2><button className="expand" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded} aria-controls="decisions">{remaining} open blocker{remaining===1?'':'s'} <span>{expanded?'−':'+'}</span></button></div>
    </div>
    {tab !== "Review" && conflictList}
    <div id="decisions" hidden={!expanded}>
    <ul id="blockers">{assessment.blockers.map(t=><li key={t}>{t}</li>)}</ul>
    <p>Only the request and approved replies affect readiness.</p>
    {assessment.exclusions.length>0&&<p>Outside this quote · {assessment.exclusions.join(' · ')}</p>}
    </div>
  </section>;
  const project = <div className="project"><div>
    <div className="eyeline"><strong title={projectName}>{projectName || "Untitled project"}</strong> <span className="project-divider">/</span>
      <span className="review-mode">{notice ? "Rules-only review" : "Gemini + rules"}</span>
    </div>
    <h1>{tab === "Review" ? "Request review" : tab==="Questions"?"Client questions":tab==="Brief"?"Project brief":tab==="Checklist"?"Deliverables checklist":tab}</h1>
  </div></div>;
  const navigation=<> <nav className="desk-nav" aria-label="Review and outputs">
      {["Review","Questions","Client reply","Brief","Checklist"].map((name,index)=>
        <button key={name} aria-pressed={tab===name} disabled={editing!==null}
          className={"flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold "+(tab===name?"bg-teal-800 text-white":"hover:bg-teal-50")}
          onClick={()=>switchTab(name)}><Icon name={(["review","help","reply","document","list"] as const)[index]}/>{name}</button>)}
    </nav>
    </>;
  const findings=<div className="findings">
    <div className="find-head"><h2>Review points <span>{items.length}</span></h2><span>{filter==="All"?"All points":visible.length+" shown"}</span></div>
    <div className="my-6 flex flex-wrap gap-2" aria-label="Filter findings" role="group">
      {["All", ...Object.keys(symbols)].map(name => {
        const count = name === "All" ? items.length : items.filter(i => i.status === name).length;
        if (!count && name !== "All") return null;
        return <button key={name} disabled={editing !== null} aria-pressed={filter === name}
          onClick={() => {filterBy(name); select(null);}}
          data-tag={name} className="filter rounded-full border border-teal-900/20 bg-white px-3 py-2 text-sm font-medium">
          {name} <span className="ml-1 tabular-nums">{count}</span>
        </button>;
      })}
    </div>

    <section aria-label="Review points" className="grid min-w-0 gap-3">
        {review.rejected > 0 && <p role="status" className="rounded-xl bg-amber-50 p-4 text-amber-900">
          Hidden suggestions with unmatched quotes: {review.rejected}. Check the original for omissions.</p>}
        {!items.length && <p>No usable points found. Return to the input and try again.</p>}
        {visible.map(item => <article data-tag={item.status} key={item.id} id={"point-" + item.id} tabIndex={-1}
          className={"panel wrap-anywhere " + (selected === item.id ? "selected" : "")}>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="badge" data-status={item.status}>{symbols[item.status]} {item.status}</span>
            <span className="category">{item.category}</span>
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
            <button disabled={editing!==null} className="trace" onClick={()=>{select(item.id);setJump("source");}}>
              <span className="block text-xs font-semibold">{edits[item.id] ? "Original context only" : "Show in request"} ↗</span>
              {(edits[item.id]||item.quote!==item.statement)&&<span className="smallquote">“{item.quote}”</span>}
            </button> :
            <p className="mt-3 text-sm text-slate-600">{item.reason} {item.quote}</p>}
        </article>)}
      </section>
  </div>;
  const pending=<section className="pending"><h2>Open decisions <span>{remaining}</span></h2>
    {conflictList}
    <ul>{assessment.blockers.filter(t=>!t.startsWith("Resolve conflicting")).map(t=><li key={t}><span>?</span>{t}</li>)}</ul>
    {assessment.exclusions.length>0&&<p>Outside this quote · {assessment.exclusions.join(' · ')}</p>}
    <button className="ask" disabled={editing!==null} onClick={()=>switchTab(remaining?'Questions':'Brief')}>{remaining?'View questions':'Open brief'} →</button>
  </section>;
const [pos,setPos]=useState(0);
const [showInput,show]=useState(false);
const asking=tab==="Questions",talk=asking||tab==="Client reply";
const list=suggestions.matches;
const text=message??client.message;
const parts=text.split(/\n\n/);
const blocks=parts.map((line,index)=>({line,index})).filter(x=>x.line.trim());
const questionsOnly=blocks.filter(x=>/^\d+\. /.test(x.line));
const qs=questionsOnly.length?questionsOnly:blocks;
const total=asking?qs.length:list.length;
const at=Math.min(pos,Math.max(0,total-1));
useEffect(()=>{
  if(tab!=="Client reply")return;
  const selected=document.querySelector<HTMLElement>('.dialogue .index button[aria-pressed=true]');
  const index=selected?.parentElement;
  if(!index||!selected||index.scrollHeight<=index.clientHeight)return;
  const item=selected.getBoundingClientRect(),bounds=index.getBoundingClientRect();
  if(item.top<bounds.top)index.scrollTop+=item.top-bounds.top;
  if(item.bottom>bounds.bottom)index.scrollTop+=item.bottom-bounds.bottom;
},[tab,at,total]);
const num=(n:number)=>String(n+1).padStart(2,'0');
const pretty=(t:string)=>t.replace(/^Resolve conflicting details about /,"").replace(/^Maybe we can add customer reviews later$/,"Customer reviews").replace(/^./,x=>x.toUpperCase());
const titles=assessment.blockers.filter(t=>t!=="Review unmatched quotes").map(pretty).concat(assessment.exclusions);
const label=(i:number)=>message!==null?"Question "+(i+1):titles[i]||"Follow-up";
const left=assessment.blockers.length;
const approvedN=incoming.length;
const write=(value:string|null)=>{resetCopy();setMessage(value)};
const fill=(value:string)=>{show(true);setReply(value);setApproved([]);setPos(0)};
const openReply=()=>{switchTab("Client reply");show(false)};
const copyBtn=<button className="action" onClick={copy} disabled={!text.trim()}><svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 20 20"><rect x="7" y="7" width="11" height="11" rx="2"/><path d="M4 13H2V2h11v2"/></svg>{copied?"Copied ✓":"Copy questions"}</button>;
const allow=!incoming.some(m=>m.quote!==m.value);
const composer=<div className="block compose"><div className="blockTitle"><h2>Client message</h2>{message!==null?<button onClick={()=>write(null)}>Restore suggested message</button>:<span>Editable</span>}</div>
<textarea className="msg" placeholder="No questions generated. Add a message if needed." aria-label="Client message" readOnly={!allow} value={text} onChange={e=>write(e.target.value)}/>
<div className="bottom"><small>{text.length} characters · Nothing is sent</small>{copyBtn}</div></div>;
const follow=client.remaining.length>0&&<details className="moreq"><summary>{client.remaining.length} follow-up questions outside this draft</summary>{client.remaining.map(q=><p key={q}>{q}</p>)}</details>;
const raw=<div className="block raw"><div className="blockTitle"><h2>Client reply {history.length+1}</h2>{approvedN?<span>Locked</span>:<span>One answer per line</span>}</div>
<textarea maxLength={3000} aria-label="Fictional client reply" readOnly={!!approvedN} placeholder="Paste a fictional reply, one answer per line. Use full answers for follow-ups." value={reply} onChange={e=>fill(e.target.value)}/>
<div className="bottom"><small>Local matching · Fictional data only</small>{approvedN?<button onClick={()=>{resetRevisedTasks(approved);setApproved([])}}>Undo this reply’s approvals</button>:<button onClick={()=>fill("")}>Clear</button>}</div></div>;
const unmatched=suggestions.unmatched.length>0&&<div className="miss"><strong>Needs a closer look</strong><p>No single match found. Check these lines with the client.</p>{suggestions.unmatched.map(q=><div key={q}>“{q}”</div>)}</div>;
const rounds=history.length>0&&<details className="moreq"><summary>Reply history · {history.length}</summary>{history.map((r,i)=><div key={i}><strong>Reply {i+1} · {r.answers.length} approved</strong><p style={{whiteSpace:"pre-wrap"}}>{r.text}</p></div>)}{!reply.trim()&&<button onClick={reopenLast}>Reopen previous reply</button>}</details>;
function approval(m:typeof list[number],i:number){
 const done=approved.includes(m.topic);
 const old=previous.find(a=>a.topic===m.topic);
 return <div key={m.topic} className="response" data-done={done}>
 <div><small>{pretty(m.topic)}</small><h3>{m.value}</h3>
 {m.quote!==m.value&&<p>Reply quote · “{m.quote}”</p>}
 {old&&<p className="replace">{done?"Replaced":"Would replace"} reply {old.round} · “{old.value}”</p>}</div>
 <button className={done?"undo":"approve"} onClick={()=>{changeApproval(m.topic);show(false);if(!done&&i<total-1)setPos(i+1)}}>{done?"Undo":"Approve"}</button></div>
}
const topics=<div className="block topics"><div className="blockTitle"><h2>Question order</h2><span>{qs.length} in draft</span></div>{qs.map(({line},i)=><button key={i} onClick={()=>{const el=document.querySelector<HTMLTextAreaElement>('.dialogue .msg');if(!el)return;const offset=text.indexOf(line);el.focus();el.setSelectionRange(offset,offset+line.length);el.scrollTop=0;const mirror=el.cloneNode() as HTMLTextAreaElement;mirror.style.cssText='position:absolute;visibility:hidden;height:0;width:'+el.offsetWidth+'px;min-height:0';el.after(mirror);mirror.value=text.slice(0,offset);el.scrollTop=Math.max(0,mirror.scrollHeight-60);mirror.remove()}}><span>{num(i)}</span>{label(i)}{i<assessment.conflicts.length&&message===null&&<small>Conflict</small>}</button>)}</div>;
const rows=list;
const focused=list[at];
const focus=<div className="pair focus">
<div className="block index"><div className="blockTitle"><h2>{asking?"Questions":"Answers"}</h2><span>{total}</span></div>{rows.map((v,i)=><button key={i} aria-pressed={i===at} onClick={()=>setPos(i)}><span>{!asking&&approved.includes(v.topic)?"✓":num(i)}</span>{pretty(v.topic)}</button>)}</div>
<div className="block focusCard"><div className="blockTitle"><b>{asking?"Question":"Answer"} {total?at+1:0} / {total}</b><span>{asking?label(at):focused&&pretty(focused.topic)}</span></div>
{!focused?<p className="empty">{asking?"All questions resolved.":"Open the reply editor to add answers."}</p>:<><div key={at} aria-live="polite" className="quotation">“{focused.quote}”</div>{approval(focused,at)}</>}
<div className="bottom"><button disabled={!at} onClick={()=>setPos(at-1)}>← Previous</button><button className="action" disabled={at>=total-1} onClick={()=>setPos(at+1)}>Next →</button></div></div>
</div>;
const discussion=<section className="dialogue">
{asking?<><div className="toolrow"><p>{qs.length?"Select a question to find it in the draft.":"No questions left. You can still write a message."}</p><button className="goNext" onClick={openReply}>Client reply →</button></div>
{!allow&&<p>Undo short reply approvals before editing.</p>}
{message!==null&&answers.length>0&&<p>Custom message retained. Restore suggestions to remove resolved questions.</p>}
<div role="status">{copied}</div>
      {fallback && <label>Clipboard unavailable. Select and copy this text manually.
        <textarea autoFocus readOnly onFocus={e=>e.target.select()} className="w-full rounded-lg border p-3" rows={6} value={fallback}/>
      </label>}
<div className={qs.length?"pair":""}>{composer}{qs.length>0&&topics}</div>{follow}</>:<>
<div className="toolrow"><p aria-live="polite">{answers.length} current answers · {base.blockers.length} → {left} open blockers</p>
<div>{total>0&&<button className="light" onClick={()=>show(!showInput)}>{showInput?"Hide reply":"View / edit reply"}</button>}
{approvedN>0&&<button className="action" onClick={()=>{nextReply();show(false);setPos(0)}}>Keep approvals and add next reply</button>}</div></div>
{rounds}
{(!total||showInput)&&raw}
{unmatched}
{approvedN>0&&approvedN<total&&<p className="mb-4 text-sm">Only approved answers will carry forward.</p>}
{total>0&&focus}
      {!history.length && message===null && base.conflicts.length>0 && <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold">Original conflict options for short replies</summary>
        <p>Use codes such as 1A only for the original question order. Use full answers for follow-ups.</p>
        {base.conflicts.slice(0,8).map((c,i)=><p key={c.title}>{c.title} · {c.evidence.map((e,j)=>(i+1)+String.fromCharCode(65+j)+" “"+e.quote+"”").join(" · ")}</p>)}
      </details>}
{!left&&<button className="action finish" onClick={()=>switchTab("Brief")}>Open brief →</button>}
</>}
</section>;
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

   <div className="work">
     {navigation}
     <div className="body-area">
     {project}
     {status}
     {notice && <p role="status" className="analysis">{notice} Check the wording before copying.</p>}
    {talk ? discussion : tab!=="Review" ? <section className="output-board">
      <div className="board-tools">
        <button onClick={copy} disabled={!copyText.trim() || editing!==null}>Copy {tab.toLowerCase()}</button>
        <button disabled={editing!==null} onClick={()=>window.print()}>Print / Save PDF</button>
        <button disabled={editing!==null} onClick={()=>downloadBrief(projectName,docs)}>Download text</button>
        <button disabled={editing!==null} onClick={()=>switchTab(tab==="Brief"?"Checklist":"Brief")}>
          {tab==="Brief"?"Checklist":"Brief"} →
        </button>
      </div>
      <p className="board-note">PDF and text downloads include both the brief and checklist.</p>
      <div role="status" className="mt-2 text-sm font-medium text-teal-800">{copied}</div>
      {fallback && <label>Clipboard unavailable. Select and copy this text manually.
        <textarea autoFocus readOnly onFocus={e=>e.target.select()} className="w-full rounded-lg border p-3" rows={6} value={fallback}/>
      </label>}
      <div className="board-progress">
        <span>{tab==="Brief"?"Personal edits are labelled “You added”.":"Replacing an answer resets its task wording and completion."}</span>
        <b role="status">{completed} of {docs.tasks.length} complete · {percent}%</b>
        <progress aria-label="Checklist progress" value={percent} max="100"/>
      </div>
      {tab==="Checklist" && !docs.tasks.length && <p>No confirmed deliverables, features or responsibilities yet.</p>}
      <div className="board-columns">
        {tab==="Brief" && <section className="board-column">
          <h3><small>01</small>Client answers<span>{answers.length}</span></h3>
          {!answers.length && <p>No approved replies yet.</p>}
          {answers.map(m=><div className="board-card" key={m.topic}>
            <div><small>Client answered · Reply {m.round}</small>
              <p>{m.conflict??m.topic} · {m.value}</p>
              <details><summary>Source</summary>“{m.quote}”</details>
            </div>
          </div>)}
        </section>}
        {columns.map(({name,rows,empty},index)=><section className="board-column" key={name}>
          <h3><small>0{index+(tab==="Brief"?2:1)}</small>{name}<span>{rows.length}</span></h3>
          {!rows.length && <p>{empty}</p>}
          {rows.map(row=><div key={row.id} className="board-card">
          {tab==="Checklist" && <input id={"task-"+row.id} type="checkbox" className="mt-1 size-5 shrink-0 "
            aria-label={"Complete "+row.text} checked={row.done} disabled={editing!==null} onChange={()=>{
              const keyboard=document.activeElement?.matches(":focus-visible");
              resetCopy();setChecked(row.done?checked.filter(n=>n!==row.id):[...checked,row.id]);
              if(keyboard)requestAnimationFrame(()=>document.getElementById("task-"+row.id)?.focus());
            }}/>}
          <div className="min-w-0 flex-1 wrap-anywhere">
            <span className="badge text-xs" data-status={items[row.id]?.status ?? (row.changed?"You added":"Confirmed")}>{row.label}</span>
            {editing===row.id ? <form className="mt-2" onSubmit={e=>{e.preventDefault();if(value.trim())save(row.id,value.trim());}}>
              <textarea aria-label="Your wording" className="w-full rounded-lg border p-3" autoFocus value={value} onChange={e=>setValue(e.target.value)} />
              <button className={actions} disabled={!value.trim()}>Save</button>
              <button type="button" className={"ml-4 "+actions} onClick={()=>edit(null)}>Cancel</button>
            </form> : <p className={"mt-2 font-semibold "+(row.done && tab==="Checklist"?"line-through":"")}>{row.text}</p>}
            {row.quote && <details><summary>Source</summary>{row.changed?"Original context only · ":""}{row.origin && row.origin+" · "}“{row.quote}”</details>}
            {row.origin && row.changed && editing===null && <button className={actions} onClick={()=>save(row.id,row.original)}>Restore approved wording</button>}
          </div>
          {editing===null && <button className={actions} aria-label={"Edit "+row.text} onClick={()=>{resetCopy();edit(row.id);setValue(row.text);}}>Edit</button>}
        </div>)}
        </section>)}
      </div>
    </section> : <>
    <div className="review-grid">
      <div className="stack">{original}{findings}</div>
      {pending}
    </div>
    </>}
    </div></div>
    {(tab==="Brief" || tab==="Checklist") && <PrintBrief name={projectName} docs={docs} answers={answers}
      status={assessment.status} blockers={assessment.blockers} exclusions={assessment.exclusions}/>}
  </main>;
}
