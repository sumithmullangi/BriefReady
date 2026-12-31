"use client";
import Account from "./account";
import AccentPicker from "./accent-picker";
import { useRef, type ReactNode } from "react";

const paths = {
  document: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h4",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12 12 14 M12 17h.01",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  arrow: "M3 12h17 M14 6l6 6-6 6",
  check: "M4 12l5 5L20 6",
  chat: "M3 4h18v13H9l-6 4z M7 9h10 M7 13h6",
  list: "M3 6l1 1 2-3 M3 12l1 1 2-3 M3 18l1 1 2-3 M10 6h11 M10 12h11 M10 18h11",
  review: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15 15l6 6",
  reply: "M10 5l-7 6 7 6v-4q8 0 11 6-1-11-11-11z",
};
export function Icon({name}:{name:keyof typeof paths}) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
export function Header({children,projects}:{children?:ReactNode;projects?:ReactNode}) {
  const dialog=useRef<HTMLDialogElement>(null);
  return <header className="mast">
    <div className="brand">
      <svg aria-hidden="true" width="36" height="38" viewBox="0 0 36 38">
        <rect x="2" y="5" width="25" height="30" rx="5" fill="#abc9aa" transform="rotate(-9 14 20)"/>
        <rect x="8" y="3" width="26" height="31" rx="5" fill="#115749"/>
        <path d="M14 11h14m-14 5h8m-8 7 4 4 9-9" fill="none" stroke="#fcfaf1" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>BriefReady
    </div>
    {children == null ? <div className="flex items-center gap-2 sm:gap-5">
      <button className="help" onClick={()=>dialog.current?.showModal()}><Icon name="help"/>How it works</button>
      {projects}<AccentPicker/><Account/>
    </div> : <><AccentPicker/>{children}</>}
    <dialog ref={dialog} className="guide" aria-labelledby="guide-title">
      <h2 id="guide-title" className="text-2xl font-semibold">How BriefReady works</h2>
      <ol className="my-5 list-decimal space-y-4 pl-5">
        <li>Paste a fictional project request. Choose local rules or send it to Gemini for AI analysis.</li>
        <li>Check each quote against the source. Review anything unclear, missing or contradictory.</li>
        <li>Copy the questions. Paste a fictional client reply and approve the answers you trust.</li>
        <li>Review the updated brief and checklist. Save to your account or copy your work before refreshing.</li>
      </ol>
      <button className="primary" onClick={()=>dialog.current?.close()}>Got it</button>
    </dialog>
  </header>;
}
