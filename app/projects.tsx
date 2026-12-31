"use client";
import { useRef, useState } from "react";
import { z } from "zod";
import { History } from "./history";
import "./library.css";
import { Share } from "./share";
import { connect } from "./account";
import { verify, type Review } from "./verify";
import type { Round } from "./replies";

const table="briefready_projects";
const summary="id,title,revision,updated_at,blockers,completed,total";
const text=z.string(), index=z.number().int().nonnegative();
const schema=z.object({
  version:z.literal(1),source:text.min(1).max(6000),notice:text,
  review:z.object({rejected:index,items:z.array(z.object({
    category:text,statement:text,quote:text,reason:text,start:index.nullable(),end:index.nullable(),
    status:z.enum(["Confirmed","Missing","Excluded","Unclear"])
  }))}),
  edits:z.record(z.string().regex(/^\d+$/),text),checked:z.array(index),
  message:text.nullable(),reply:text,approved:z.array(text),
  history:z.array(z.object({text,answers:z.array(z.object({
    topic:text,quote:text,value:text,ids:z.array(index),conflict:text.optional(),round:index.optional()
  }))}))
});
export type Snapshot=Omit<z.infer<typeof schema>,"review"|"history">&{review:Review;history:Round[]};
type Row={id:string;title:string;revision:number;updated_at:string;blockers:number;completed:number;total:number};
export type Project={row:Row;snapshot:Snapshot};

function restore(value:unknown):Snapshot {
  const saved=schema.parse(value);
  const verified=verify(saved.source,saved.review.items.map(i=>({...i,status:i.status==="Confirmed"?"Candidate":i.status})));
  if(verified.items.length!==saved.review.items.length ||
     verified.items.some((i,n)=>i.status!==saved.review.items[n].status ||
       i.start!==saved.review.items[n].start || i.end!==saved.review.items[n].end) ||
     saved.history.some(r=>r.answers.some(a=>!a.quote.trim() || !r.text.includes(a.quote))))
    throw new Error("Invalid project evidence");
  return {...saved,review:{...saved.review,items:verified.items.map((item,i)=>({...item,reason:saved.review.items[i].reason}))}};
}

export function Projects({owner,open}:{owner:string;open:(project:Project)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [notice,setNotice]=useState("");
  const [rows,setRows]=useState<Row[]>([]);
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("All");
  const stage=(r:Row)=>r.blockers?"Needs answers":
    r.total>0&&r.completed===r.total?"Complete":"In progress";
  const matches=rows.filter(r=>r.title.toLowerCase().includes(query.trim().toLowerCase()));
  const visible=matches.filter(r=>filter==="All"||stage(r)===filter);
  function resetFilters(){setQuery("");setFilter("All");}
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function run(action:"list"|"open"|"delete",row?:Row){
    const db=connect();
    if(!db || busy) return;
    if(action==="delete" && !window.confirm("Permanently delete “"+row?.title+"” and all its versions, replies and review links?")) return;
    setBusy(true);
    setError("");
    try{
      setNotice("");
      const projects=db.from(table);
      if(!row){
        resetFilters();
        setRows([]);
        dialog.current?.showModal();
        const result=await projects.select(summary).eq("owner_id",owner).order("updated_at",{ascending:false});
        if(result.error) throw result.error;
        setRows(result.data);
      }else if(action==="delete"){
        const result=await projects.delete().eq("owner_id",owner).eq("id",row.id).eq("revision",row.revision).select("id").single();
        if(result.error) throw result.error;
        setRows(old=>old.filter(item=>item.id!==row.id));
      }else{
        const result=await projects.select(summary+",snapshot").eq("owner_id",owner).eq("id",row.id).single();
        if(result.error) throw result.error;
        const data=result.data as unknown as Row & {snapshot:unknown};
        const snapshot=restore(data.snapshot);
        if(!dialog.current?.open) return;
        dialog.current.close();
        open({row:data,snapshot});
      }
    }catch{setError("Could not "+action+" projects. Close and reopen this list to retry. Check your connection and account.");}
    finally{setBusy(false);}
  }
  return <>
    <button className="example-btn" disabled={busy} onClick={()=>run("list")}>My projects</button>
    <dialog ref={dialog} className="guide library" aria-labelledby="projects-title">
      <div className="flex items-center justify-between"><h2 id="projects-title" className="text-xl font-semibold">My projects</h2>
        <button className="help" onClick={()=>dialog.current?.close()}>Close</button></div>
      {notice && <p role="status">{notice}</p>}
      {busy && <p role="status">Working…</p>}
      {error && <p role="alert">{error}</p>}
      {!busy&&!error&&!rows.length && <p className="mt-4">No saved projects yet. Review a request and choose Save project.</p>}
      {!!rows.length&&<div className="library-tools">
        <input type="search" aria-label="Search projects" placeholder="Search projects…" value={query} onChange={e=>setQuery(e.target.value)}/>
        <div>{["All","Needs answers","In progress","Complete"].map(name=>
          <button key={name} aria-pressed={filter===name} onClick={()=>setFilter(name)}>
            {name} · {matches.filter(r=>name==="All"||stage(r)===name).length}
          </button>)}</div>
        {!visible.length&&<p role="status">No matching projects. <button onClick={resetFilters}>Clear filters</button></p>}
      </div>}
      {visible.map(row=><article key={row.id} className="library-row">
        <header><span aria-hidden="true">{row.title.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join("").toUpperCase()}</span>
          <div><h3 title={row.title}>{row.title}</h3><small>Version {row.revision}</small></div></header>
        <div><strong>{row.blockers?row.blockers+" open blocker"+(row.blockers===1?"":"s"):"Ready to quote"}</strong>
          <small>{new Date(row.updated_at).toLocaleString()}</small></div>
        <div>{row.completed}/{row.total} tasks complete
          <progress aria-label={"Progress for "+row.title} value={row.completed} max={row.total||1}/></div>
        <div className="library-actions">
          <button className="example-btn" disabled={busy} onClick={()=>run("open",row)}>Open</button>
          <History row={row} owner={owner} validate={restore} onRestore={updated=>{
            resetFilters();
            setRows(old=>[updated,...old.filter(r=>r.id!==updated.id)]);
            setNotice("Restored as version "+updated.revision+". Previous approvals stay on their original versions.");
          }}/>
          <button className="text-red-800" disabled={busy} onClick={()=>run("delete",row)}>Delete</button>
        </div>
      </article>)}
    </dialog>
  </>;
}

export function SaveProject({owner,initial,snapshot,progress,editing,onSaved,preview,onReply}:{
  preview:string; onReply:(text:string)=>boolean;
  onSaved:(title:string)=>void;
  owner:string;initial?:Project;snapshot:Snapshot;progress:Pick<Row,"blockers"|"completed"|"total">;editing:boolean
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [saved,setSaved]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [title,setTitle]=useState(initial?.row.title??"");
  const dirty=editing || JSON.stringify(saved?.snapshot)!==JSON.stringify(snapshot);
  async function save(copy:boolean){
    const db=connect();
    if(!db || busy || !title.trim() || editing) return;
    setBusy(true);
    setError("");
    try{
      restore(snapshot);
      if(new Blob([JSON.stringify(snapshot)]).size>524288){
        setError("This project exceeds the 512 KiB limit. Copy your work before leaving.");
        return;
      }
      const row=copy?undefined:saved?.row;
      const payload={owner_id:owner,title:title.trim(),snapshot,...progress};
      const query=row ? db.from(table).update({...payload,revision:row.revision+1,updated_at:new Date().toISOString()})
        .eq("owner_id",owner).eq("id",row.id).eq("revision",row.revision) : db.from(table).insert(payload);
      const result=await query.select(summary).maybeSingle();
      if(result.error) throw result.error;
      if(!result.data){
        setError("This project changed or was deleted elsewhere. Save a copy to keep your changes.");
        return;
      }
      setSaved({row:result.data,snapshot});
      onSaved(result.data.title);
      dialog.current?.close();
    }catch{setError("Save could not be verified. Keep this tab open and check your connection and account.");}
    finally{setBusy(false);}
  }
  return <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
    <span role="status" className="save-state">{saved?<><span title={saved.row.title}>{saved.row.title}</span>{dirty?" · Unsaved changes":" · Saved"}</>:"Unsaved"}</span>
    <button disabled={editing||busy} className="example-btn" onClick={()=>{
      setError("");setTitle(saved?.row.title??"");dialog.current?.showModal();
    }}>Save project</button>
    {saved && <Share key={saved.row.id+"-"+saved.row.revision} id={saved.row.id} revision={saved.row.revision}
      dirty={dirty} onReply={onReply} body={saved.row.title+"\n\n"+preview}/>}
    <dialog className="guide" ref={dialog} aria-labelledby="save-title" onCancel={e=>{if(busy)e.preventDefault();}}>
      <h2 id="save-title" className="text-xl font-semibold">Save project</h2>
      <p className="my-3">This saves your fictional request, review, edits, questions, replies and checklist to your private Supabase project list. Updating keeps the previous version in private history and closes its review link. Future changes require another save.</p>
      <label>Project name<input className="my-2 w-full rounded-lg border p-3" value={title} maxLength={80} disabled={busy} onChange={e=>setTitle(e.target.value)}/></label>
      {error && <p role="alert" className="my-2 text-red-800">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy||!title.trim()} className="primary" onClick={()=>save(false)}>{busy?"Saving…":saved?"Update project":"Save to cloud"}</button>
        {saved&&<button disabled={busy||!title.trim()} className="example-btn" onClick={()=>save(true)}>Save a copy</button>}
        <button disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
      </div>
    </dialog>
  </div>;
}
