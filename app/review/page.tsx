"use client";
import {useEffect,useState} from "react";
import {connect} from "../account";
import AccentPicker from "../accent-picker";
import {SharedBrief} from "../shared-brief";

type Review={body:string;revision:number;blockers:number;answered:boolean};
async function request(key:string,d:"approve"|"clarify"|null,f:string|null){
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key))return null;
  const db=connect();
  if(!db) throw Error();
  const {data,error}=await db.rpc("brief_review",{k:key,d,f});
  if(error) throw error;
  return data as Review|null;
}

export default function ClientReview(){
  const [review,setReview]=useState<Review|null>(null);
  const [text,setText]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("Opening review…");
  const [key,setKey]=useState("");
  const [agree,setAgree]=useState(false);
  useEffect(()=>{
    const token=window.location.hash.slice(1);
    let cancelled=false;
    const reload=()=>window.location.reload();
    window.addEventListener("hashchange",reload);
    request(token,null,null).then(data=>{
      if(cancelled)return;
      setKey(token);setReview(data);
      setNote(data?"":"This link is invalid, expired or no longer active. Ask for a new link.");
    }).catch(()=>{if(!cancelled)setNote("Could not reach BriefReady. Refresh to try again.");});
    return ()=>{cancelled=true;window.removeEventListener("hashchange",reload);};
  },[]);
  async function send(decision:"approve"|"clarify"){
    if(busy || !review || review.answered || window.location.hash.slice(1)!==key)return;
    if(!window.confirm(decision==="approve"?"Approve this version? This is your only response.":"Send this clarification as your only response?"))return;
    setBusy(true);setNote("");
    try{
      const data=await request(key,decision,decision==="clarify"?text.trim():null);
      if(!data){setNote("Response unavailable. The link may have closed or already received a response.");return;}
      setReview(data);setText("");setNote(decision==="approve"?"Approval recorded.":"Clarification sent.");
    }catch{setNote("Unable to confirm delivery. Check your connection before retrying.");}
    finally{setBusy(false);}
  }
  return <main className="client-page">
    <header className="mast">
      <div className="brand"><span aria-hidden="true">✓</span>BriefReady</div>
      <AccentPicker/>
    </header>
    <p className="kicker">Client review</p>
    {review && <>
      <div className="client-title">
        <h1>Review version {review.revision}</h1>
        {!review.answered&&<button type="button" onClick={()=>{
          const response=document.getElementById("respond");
          response?.focus({preventScroll:true});
          response?.scrollIntoView({block:"start"});
        }}>Your response ↓</button>}
      </div>
      <div className="client-grid">
      <SharedBrief body={review.body}/>
      <div className="client-side" id="respond" tabIndex={-1}>
      {review.answered?<div className="receipt"><h2>Response received</h2><p>This version has received a response.</p></div>:
      <section className="grid gap-4">
        <h2 className="text-xl font-semibold">Your response</h2>
        <p>One response per link. Only the project owner can read your message. Use fictional details only.</p>
        {review.blockers>0 && <p className="pending-note">{review.blockers} open {review.blockers===1?"decision":"decisions"}. Approval is unavailable until the owner resolves all open blockers.</p>}
        <label>Answers or changes
          <textarea className="mt-2 w-full rounded-xl border p-3" rows={5} disabled={busy} maxLength={3000}
            placeholder="Write full answers, one per line." value={text} onChange={e=>{setText(e.target.value);setAgree(false);}}/>
        </label>
        <small className="answer-count">{text.length.toLocaleString()} / 3,000</small>
        <button className={review.blockers||text.trim()?"primary":"secondary"} disabled={busy||!text.trim()} onClick={()=>send("clarify")}>Send clarification</button>
        {review.blockers===0 && <>
          <div className="approval-divider">{text.trim()?"Clear your message to approve instead":"Or approve this version"}</div>
          <label className="flex gap-2"><input type="checkbox" checked={agree} disabled={busy||!!text.trim()} onChange={e=>setAgree(e.target.checked)}/>I approve this version including its stated exclusions.</label>
          <button className="primary" disabled={busy||!agree||!!text.trim()} onClick={()=>send("approve")}>Approve brief</button>
        </>}
      </section>}
      <p role="status">{busy?"Sending…":note}</p>
      </div></div>
    </>}
    {!review&&<div className="client-empty"><p role="status">{note}</p>
      {note.startsWith("Could not")&&<button className="example-btn" onClick={()=>window.location.reload()}>Try again</button>}
    </div>}
  </main>;
}
