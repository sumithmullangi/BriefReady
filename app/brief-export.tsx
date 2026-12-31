import type { outputs } from "./outputs";

type ExportProps = {
  name:string;
  status:string;
  blockers:string[];
  exclusions:string[];
  docs:ReturnType<typeof outputs>;
  answers:NonNullable<Parameters<typeof outputs>[3]>;
};

export function downloadBrief(name:string,docs:ExportProps["docs"]) {
  const text=[name,docs.brief,docs.checklist].filter(Boolean).join("\n\n");
  const url=URL.createObjectURL(new Blob(["\uFEFF",text],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;
  link.download="BriefReady"+(name?"-"+name.replace(/[^\p{L}\p{N} -]/gu,"_"):"")+"-brief.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function PrintBrief({name,status,blockers,exclusions,docs,answers}:ExportProps) {
  return <section className="paper">
    <div className="paper-brand">BriefReady &nbsp; / &nbsp; Project brief</div>
    <h1>{name||"Project brief"}</h1>
    <div className="paper-status">{status} · {blockers.length} open {blockers.length===1?"blocker":"blockers"}</div>
    {blockers.length>0 && <><h2>Open decisions</h2>
      {blockers.map((b,i)=><p key={i}>• {b}</p>)}</>}
    {exclusions.length>0 && <><h2>Outside this quote until clarified</h2>
      {exclusions.map((e,i)=><p key={i}>• {e}</p>)}</>}
    {answers.length>0 && <><h2>Approved replies</h2>
      {answers.map((a,i)=><div className="paper-line decision" key={i}>
        <strong>{a.conflict??a.topic}</strong>
        <span>{a.value}{a.quote!==a.value && <small> “{a.quote}”</small>}</span>
        <small>Reply {a.round}</small>
      </div>)}</>}
    <h2>Scope and evidence</h2>
    {docs.rows.map(row=><div className="paper-line" key={row.id}>
      <strong>{row.label}</strong><span>{row.line.slice(row.label.length+3)}</span>
    </div>)}
    <div className="paper-brand checklist-start">BriefReady &nbsp; / &nbsp; {name||"Project brief"}</div>
    <h1>Deliverables checklist</h1>
    <div className="paper-status">{docs.tasks.filter(t=>t.done).length}/{docs.tasks.length} complete</div>
    {!docs.tasks.length && <p>No confirmed tasks yet.</p>}
    {docs.tasks.map(task=><div className="paper-line task-row" key={task.id}>
      <strong>{task.done?"[x] Done":"[ ] Open"}</strong>
      <span>{task.changed?task.line.slice(task.label.length+3):task.text}</span>
      <small>{task.changed?task.label:task.origin||task.label}</small>
    </div>)}
  </section>;
}
