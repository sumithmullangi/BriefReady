"use client";
import { useRef,useState } from "react";
import { connect } from "./account";
import {SharedBrief} from "./shared-brief";

type Link={token:string;revision:number;expires_at:string;revoked:boolean;decision:"approve"|"clarify"|null;feedback:string|null;responded_at:string|null};
type Props={id:string;revision:number;body:string;dirty:boolean;onReply:(text:string)=>boolean};
const fields="token,revision,expires_at,revoked,decision,feedback,responded_at";
export function Share({id,revision,body,dirty,onReply}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [links,setLinks]=useState<Link[]>([]);
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  const [note,setNote]=useState("");
  const [origin,setOrigin]=useState("");
  const existing=links.find(l=>!l.revoked);
  const active=existing && existing.revision===revision && Date.parse(existing.expires_at)>Date.now();
  const url=active?origin+"/review#"+existing.token:"";
  async function sync(action:"list"|"create"|"revoke"){
    const db=connect();
    if(!db || busy) return;
    setNote("");setBusy(true);setReady(false);
    if(!dialog.current?.open){
      setOrigin(window.location.origin);
      setLinks([]);
      dialog.current?.showModal();
    }
    try{
      const table=()=>db.from("brief_links");
      if(action==="create"){
        const {error}=await table().insert({project_id:id,revision,body});
        if(error) throw error;
      }else if(action==="revoke" && existing){
        const {error}=await table().update({revoked:true}).eq("project_id",id).eq("token",existing.token).select("token").single();
        if(error) throw error;
      }
      const {data,error}=await table().select(fields).eq("project_id",id).order("created_at",{ascending:false});
      if(error) throw error;
      setLinks(data);setReady(true);
      if(action==="revoke") setNote("Link revoked. Previous responses are retained.");
    }catch{
      setNote("Could not verify link status. Refresh status or reopen the latest saved project.");
    }finally{setBusy(false);}
  }
  async function copy(){
    try{await navigator.clipboard.writeText(url);setNote("Link copied.");}
    catch{setNote("Select the address above and copy it manually.");}
  }
  return <>
    <button className="example-btn" disabled={busy} onClick={()=>sync("list")}>Client review</button>
    <dialog ref={dialog} className="guide share-window text-left font-normal" aria-labelledby="sharing">
      <div className="flex justify-between gap-2"><h2 className="text-xl font-semibold" id="sharing">Client review</h2>
        <button className="help" onClick={()=>dialog.current?.close()}>Close</button></div>
      <p className="my-3">Anyone with the link can read this version and respond once without signing in. Their identity is unverified. Links expire in 7 days or when you update the project.</p>
      {/^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(origin)&&<p className="mb-3 rounded-lg bg-amber-50 p-3 text-amber-950">Local preview only. Test in another browser on this computer. External clients need a deployed site.</p>}
      <button className="help" disabled={busy} onClick={()=>sync("list")}>Refresh status</button>
      {ready && existing && <div className="link-box my-3 grid gap-3">
        <strong>Version {existing.revision} · {!active?"Link inactive":existing.decision?"Response received":"Waiting for response"}</strong>
        {active && <>
          <p>Expires {new Date(existing.expires_at).toLocaleString()}</p>
          <input className="w-full min-w-0 border rounded-lg p-2" aria-label="Review address" readOnly value={url} onFocus={e=>e.target.select()}/>
          <button className="primary" onClick={copy}>Copy link</button>
        </>}
        <button className="text-red-800" onClick={()=>sync("revoke")}>{active?"Revoke link":"Retire inactive link"}</button>
      </div>}
      {ready && !existing && (dirty?<p className="my-3">Save your changes before sharing.</p>:<>
        <h3 className="mt-4 font-semibold">What the client will see · Version {revision}</h3>
        <div className="share-preview" tabIndex={0} role="region" aria-label="Shared brief preview"><SharedBrief body={body}/></div>
        <button className="primary" disabled={body.length>100000} onClick={()=>sync("create")}>Create review link</button>
        {body.length>100000 && <p>Shorten this brief to 100,000 characters before sharing.</p>}
      </>)}
      <p role="status" className="my-2">{busy?"Checking…":note}</p>
      {ready && links.filter(l=>l.decision).map(l=><div key={l.token} className="response-record">
        <h3 className="font-semibold">Version {l.revision} · {l.decision==="approve"?"Approved":"Clarification received"}</h3>
        <p>Unverified reviewer · {l.responded_at && new Date(l.responded_at).toLocaleString()}</p>
        {l.feedback && <>
          <p className="my-2 whitespace-pre-wrap wrap-anywhere">{l.feedback}</p>
          <button className="example-btn" onClick={()=>{
            if(onReply(l.feedback!))dialog.current?.close();
            else setNote("Finish editing and clear or archive your current reply before importing.");
          }}>Review as client reply</button>
        </>}
      </div>)}
    </dialog>
  </>;
}
