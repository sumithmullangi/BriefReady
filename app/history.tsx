"use client";

import {useRef,useState} from "react";
import {connect} from "./account";
import type {Project,Snapshot} from "./projects";
import {assess} from "./rules";
import {currentAnswers,matchReply,applyReply} from "./replies";
import {outputs,questions} from "./outputs";

type Row=Project["row"];
type Version=Omit<Row,"id">;
type ResponseRow={revision:number;decision:string|null;body:string;feedback:string|null;responded_at:string|null};
type Props={row:Row;owner:string;validate:(raw:unknown)=>Snapshot;onRestore:(row:Row)=>void};
const fields="revision,title,updated_at,blockers,completed,total";

function renderVersion(v:Version,s:Snapshot){
  const base=assess(s.source,s.review);
  const incoming=matchReply(base,s.reply,s.message===null&&!s.history.length).matches.filter(m=>s.approved.includes(m.topic));
  const answers=currentAnswers([...s.history,{text:s.reply,answers:incoming}]);
  const assessment=applyReply(base,answers);
  const docs=outputs(assessment,s.edits,s.checked,answers);
  return {
    Project:[v.title,assessment.status],
    Requirements:[...docs.answerLines,...docs.rows.map(r=>r.line)],
    "Open decisions":assessment.blockers,
    Exclusions:assessment.exclusions,
    Checklist:docs.tasks.map(t=>(t.done?"[x] ":"[ ] ")+t.line),
    Questions:[s.message??questions(assessment).message].filter(Boolean),
    Replies:[...s.history.map(r=>r.text),s.reply].filter(Boolean),
    "Original request":[s.source]
  };
}

function difference(a:string[],b:string[]){
  const remaining=new Map<string,number>();
  for(const item of b)remaining.set(item,(remaining.get(item)??0)+1);
  return a.filter(item=>{
    const count=remaining.get(item);
    if(!count)return true;
    remaining.set(item,count-1);
    return false;
  });
}

type Detail={meta:Version;snapshot:Snapshot;sections:ReturnType<typeof renderVersion>};
function Comparison({left,right}:{left:Detail;right:Detail}){
  const changes=(Object.keys(left.sections) as (keyof Detail["sections"])[]).map(section=>({
    section,removed:difference(left.sections[section],right.sections[section]),
    added:difference(right.sections[section],left.sections[section])
  })).filter(c=>c.removed.length||c.added.length);
  return <section className="my-4 text-sm">
    <h3 className="font-semibold">Changes · v{left.meta.revision} → v{right.meta.revision}</h3>
    {!changes.length&&<p>No differences in the displayed content.</p>}
    {changes.map(c=><div className="mt-3" key={c.section}>
      <h4 className="font-semibold">{c.section}</h4>
      {c.removed.map((line,i)=><p className="my-1 whitespace-pre-wrap rounded bg-rose-50 p-2 text-rose-950" key={i}>− {line}</p>)}
      {c.added.map((line,i)=><p className="my-1 whitespace-pre-wrap rounded bg-teal-50 p-2 text-teal-950" key={i}>+ {line}</p>)}
    </div>)}
  </section>;
}

export function History({row,owner,validate,onRestore}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [versions,setVersions]=useState<Version[]>([]);
  const [reviews,setReviews]=useState<ResponseRow[]>([]);
  const [pair,setPair]=useState<Detail[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  async function load(v:Version):Promise<Detail>{
    const db=connect()!;
    const query=v.revision===row.revision?
      db.from("briefready_projects").select("snapshot").eq("owner_id",owner).eq("id",row.id):
      db.from("brief_versions").select("snapshot").eq("project_id",row.id);
    const result=await query.eq("revision",v.revision).single();
    if(result.error)throw result.error;
    const snapshot=validate(result.data.snapshot);
    return {meta:v,snapshot,sections:renderVersion(v,snapshot)};
  }

  async function run(action:"open"|"select"|"restore",side=0,revision=0){
    const db=connect();
    if(!db||busy)return;
    setBusy(true);setError("");
    try{
      if(action==="open"){
        setPair([]);setVersions([]);setReviews([]);
        dialog.current?.showModal();
        const [past,responses]=await Promise.all([
          db.from("brief_versions").select(fields).eq("project_id",row.id).order("revision",{ascending:false}),
          db.from("brief_links").select("revision,decision,feedback,responded_at,body").eq("project_id",row.id).order("created_at",{ascending:false})
        ]);
        if(past.error||responses.error)throw Error();
        setVersions([row,...past.data]);
        setReviews(responses.data);
        const selected=past.data.length?[past.data[0],row]:[row];
        setPair(await Promise.all(selected.map(load)));
      }else if(action==="select"){
        const selected=versions.find(v=>v.revision===revision);
        if(!selected)return;
        const next=[...pair];next[side]=await load(selected);setPair(next);
      }else{
        const {meta,snapshot}=pair[side];
        if(meta.revision>=row.revision || !window.confirm("Restore version "+meta.revision+" as version "+(row.revision+1)+"? This closes the current review link. Earlier versions and approvals stay in history."))return;
        const {title,blockers,completed,total}=meta;
        const result=await db.from("briefready_projects")
          .update({owner_id:owner,title,blockers,completed,total,snapshot,revision:row.revision+1})
          .eq("owner_id",owner).eq("id",row.id).eq("revision",row.revision).select("id,revision,title,updated_at,blockers,completed,total").maybeSingle();
        if(result.error||!result.data)throw Error();
        dialog.current?.close();
        onRestore(result.data);
      }
    }catch{
      setError(action==="restore"?"Restore could not be confirmed. Reopen My projects to check the latest version.":"Unable to load this version. Reopen My projects to refresh the list.");
    }finally{setBusy(false);}
  }

  return <>
    <button className="example-btn" disabled={busy} onClick={()=>run("open")}>History</button>
    <dialog className="guide archive-view wrap-anywhere" ref={dialog} aria-label="Version history"
      onCancel={e=>{if(busy)e.preventDefault();}}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Version history</h2>
        <button className="help" disabled={busy} onClick={()=>dialog.current?.close()}>Back to projects</button>
      </div>
      <p className="mb-4">{row.title} · Current version {row.revision}</p>
      {busy&&<p role="status">Working…</p>}
      {error&&<p role="alert" className="text-red-800">{error}</p>}
      {versions.length===1&&<p className="my-3 text-sm">This is the first full version available. Update the project to compare changes.</p>}
      <div className="archive-layout">
      <nav aria-label="Version timeline">
        {versions.map(v=><button key={v.revision} disabled={busy} aria-pressed={pair[0]?.meta.revision===v.revision}
          onClick={()=>run("select",0,v.revision)}>
          <small>V{v.revision} · {new Date(v.updated_at).toLocaleDateString()}</small>
          <strong>{v.revision===row.revision?"Current version":v.title}</strong>
          <small>{v.blockers} blockers · {v.completed}/{v.total} tasks</small>
        </button>)}
      </nav>
      <div className="min-w-0">
      {pair.length>0&&<div className="archive-pair">
        {pair.map(({meta,sections},side)=><section key={side} className="min-w-0 rounded-xl border border-teal-900/20 p-3 text-sm">
          <label className="font-semibold">{side?"Compare with":"View version"}
            <select disabled={busy} className="my-2 block w-full rounded-lg border p-2" value={meta.revision}
              onChange={e=>run("select",side,Number(e.target.value))}>
              {versions.map(v=><option key={v.revision} value={v.revision}>Version {v.revision}{v.revision===row.revision?" · Current":""}</option>)}
            </select>
          </label>
          <p>{new Date(meta.updated_at).toLocaleString()}</p>
          <p>{meta.blockers} open blockers · {meta.completed}/{meta.total} tasks complete</p>
          {reviews.some(r=>r.revision===meta.revision&&r.decision==="approve")&&<p className="font-semibold text-teal-800">Approved · unverified reviewer</p>}
          <details className="my-3"><summary className="cursor-pointer font-semibold">View saved content</summary>
            {Object.entries(sections).map(([name,lines])=>lines.length>0&&<div key={name}>
              <h4 className="mt-3 font-semibold">{name}</h4>
              {lines.map((line,i)=><p key={i} className="mb-1 whitespace-pre-wrap">{line}</p>)}
            </div>)}
          </details>
          {meta.revision<row.revision&&<button disabled={busy} className="example-btn" onClick={()=>run("restore",side)}>Restore version {meta.revision}</button>}
        </section>)}
      </div>}
      {pair.length===2&&<Comparison left={pair[0]} right={pair[1]}/>}
      {!!reviews.length&&<div className="mt-5 border-t border-slate-200 pt-4 text-sm">
        <h3 className="font-semibold">Shared copies and responses</h3>
        <p>Each response applies only to the version shared. Reviewer identities are unverified.</p>
        {reviews.map((r,i)=><details key={i} className="mt-3">
          <summary className="cursor-pointer font-semibold">Version {r.revision} · {r.decision==="approve"?"Approved":r.decision==="clarify"?"Clarification received":"No response"}</summary>
          {r.responded_at&&<p>{new Date(r.responded_at).toLocaleString()}</p>}
          {r.feedback&&<p className="my-2 whitespace-pre-wrap rounded bg-teal-50 p-2">{r.feedback}</p>}
          <p className="mt-3 font-semibold">Text shared with reviewer</p>
          <p className="whitespace-pre-wrap">{r.body}</p>
        </details>)}
      </div>}
      </div></div>
    </dialog>
  </>;
}
