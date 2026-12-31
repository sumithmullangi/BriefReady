"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let client:SupabaseClient|undefined;
export function connect(){
  if(!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || !key?.startsWith("sb_publishable_")) return;
  return client ??= createClient(url,key,{auth:{flowType:"pkce",detectSessionInUrl:true}});
}
const titles={login:"Sign in",signup:"Create account",forgot:"Send reset link",reset:"Set new password",profile:"Your profile"};
type Mode=keyof typeof titles;

export default function Account(){
  const dialog=useRef<HTMLDialogElement>(null);
  const [user,setUser]=useState<User|null>(null);
  const [mode,setMode]=useState<Mode>("login");
  const [info,setInfo]=useState("");
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  function show(next:Mode){
    setMode(next);
    setInfo("");
  }
  useEffect(()=>{
    const db=connect();
    if(!db) return;
    setReady(true);
    const {data}=db.auth.onAuthStateChange((event,session)=>{
      setUser(session?.user??null);
      if(event==="PASSWORD_RECOVERY"){
        show("reset");
        dialog.current?.showModal();
      } else if(event==="SIGNED_OUT") show("login");
    });
    return ()=>data.subscription.unsubscribe();
  },[]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!client || busy) return;
    const data=new FormData(event.currentTarget);
    const email=String(data.get("email")??"").trim();
    const password=String(data.get("password")??"");
    const redirectTo=window.location.origin+"/";
    setBusy(true);
    setInfo("");
    try {
      const auth=client.auth;
      if(mode==="forgot"){
        const {error}=await auth.resetPasswordForEmail(email,{redirectTo});
        if(error) throw error;
        setInfo("If registered, open the reset email in this browser.");
      } else if(mode==="reset"){
        const {error}=await auth.updateUser({password});
        if(error) throw error;
        show("profile");
        setInfo("Password updated.");
      } else if(mode==="profile"){
        const {error}=await auth.signOut({scope:"local"});
        if(error) throw error;
        dialog.current?.close();
      } else {
        const result=mode==="signup" ?
          await auth.signUp({email,password,options:{emailRedirectTo:redirectTo}}) :
          await auth.signInWithPassword({email,password});
        if(result.error) throw result.error;
        if(result.data.session) dialog.current?.close();
        else {show("login");setInfo("Check your inbox for a confirmation link. Open it in this browser.");}
      }
    } catch(error){
      const status=(error as {status?:number})?.status;
      if (!status || status>=500) {
        setInfo("Cannot reach the sign-in service. Check your network or continue as a guest.");
      } else if (status===429) {
        setInfo("Too many attempts. Try again later.");
      } else {
        setInfo(mode==="login"?"Check your sign-in details and email confirmation.":"Could not complete this request. Please try again.");
      }
    } finally {setBusy(false);}
  }
  async function google(){
    if(!client || busy) return;
    if(document.querySelector<HTMLTextAreaElement>("#request")?.value &&
       !window.confirm("Google sign-in will leave this page and clear the unsaved request. Continue?")) return;
    setBusy(true);
    try{
      const {error}=await client.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+"/"}});
      if(error) throw error;
    }catch{setInfo("Google sign-in is unavailable.");}
    finally{setBusy(false);}
  }
  return <>
    <button className="example-btn shrink-0" onClick={()=>{show(user?"profile":"login");dialog.current?.showModal();}}>
      {user?"Profile":"Sign in"}
    </button>
    <dialog ref={dialog} aria-labelledby="account-title" className="guide" closedby="any" onClose={()=>{dialog.current?.querySelector("form")?.reset();setInfo("");}}>
      <h2 id="account-title" className="text-2xl font-semibold">{titles[mode]}</h2>
      <button type="button" className="account-close" aria-label="Close account dialog"
        onClick={()=>dialog.current?.close()}>×</button>
      <p className="my-3 text-sm text-slate-600">Saving is optional. Unsaved changes clear on refresh.</p>
      {!ready ? <p role="status">Sign-in is awaiting project setup. You can use all brief tools as a guest.</p> :
      <form key={mode} className="grid gap-4" onSubmit={submit}>
        {mode==="profile" ? <p className="wrap-anywhere">{user?.email}</p> :
          mode!=="reset" && <label>Email<input className="mt-1 w-full rounded-lg border p-3" type="email" name="email" autoComplete="email" required/></label>}
        {mode!=="forgot" && mode!=="profile" && <label>{mode==="login"?"Password":"New password (at least 8 characters)"}
          <input className="mt-1 w-full rounded-lg border p-3" name="password" type="password" minLength={mode==="login"?1:8} autoComplete={mode==="login"?"current-password":"new-password"} required/>
        </label>}
        <button className="primary" disabled={busy}>{busy?"Please wait…":mode==="profile"?"Sign out":titles[mode]}</button>
        {mode==="login" && <>
          {process.env.NEXT_PUBLIC_GOOGLE_AUTH==="true" && <button type="button" disabled={busy} className="secondary" onClick={google}>Continue with Google</button>}
          <button type="button" disabled={busy} onClick={()=>show("signup")}>Create account</button>
          <button type="button" disabled={busy} onClick={()=>show("forgot")}>Forgot password?</button>
        </>}
        {mode==="profile" && <button type="button" disabled={busy} onClick={()=>show("reset")}>Change password</button>}
        {(mode==="signup" || mode==="forgot") && <button type="button" disabled={busy} onClick={()=>show("login")}>Back to sign in</button>}
      </form>}
      <p role="status" className="my-3 text-sm">{info}</p>
      <button disabled={busy} className="help" onClick={()=>dialog.current?.close()}>{user?"Close":"Continue as guest"}</button>
    </dialog>
  </>;
}
