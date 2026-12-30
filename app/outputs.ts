import type { assess } from "./rules";
type Assessment = ReturnType<typeof assess>;

const wording: [RegExp,string][] = [
  [/deliverable|project type/i,"What should I deliver at the end of this project?"],
  [/pages|site structure/i,"Which pages do you need for launch?"],
  [/scope|features/i,"What should users be able to do in the first release?"],
  [/product count|number of products|catalogue size/i,"How many products will launch, including size and colour variants?"],
  [/payment|gateway/i,"How should payments work? A) You check UPI payments manually. B) A gateway confirms orders automatically. C) Another method."],
  [/shipping|collection|delivery method/i,"How should delivery work? A) You arrange it manually. B) Checkout calculates shipping. C) Another arrangement."],
  [/deadline|launch date|timeline|asap|quickly|urgent/i,"What exact date do you need this ready, and is it tied to an event?"],
  [/acceptance|definition of done|sign.off/i,"What will you check before approving the finished work?"],
  [/written content|product text|content provider|copywriting/i,"Who will provide the final text and when?"],
  [/hosting|domain/i,"Should the quote include hosting and domain fees or will you pay them separately?"],
  [/modern|premium|aesthetic|visual style/i,"Could you share two examples of the style you want and what you like about them?"],
  [/budget/i,"What budget should I work within, and which costs should it cover?"],
];

export function questions(a:Assessment) {
  const conflicts=a.conflicts.map(c=>{
    const choices=c.evidence.map((e,i)=>String.fromCharCode(65+i)+") “"+e.quote+"”");
    return "Which should I use for the "+c.title.toLowerCase()+"? "+choices.join(" ")+" Or something else?";
  });
  const ask=(topic:string)=>wording.find(([pattern])=>pattern.test(topic))?.[1] ??
    "Could you clarify what you need for “"+topic+"”?";
  const open=a.blockers.filter(b=>!b.startsWith("Resolve conflicting details about ") && b!=="Review unmatched quotes");
  const ordered=[...new Set([...conflicts,...open.map(ask),...a.exclusions.map(ask)])];
  const first=ordered.slice(0,8);
  return {
    message:first.length ? ["Hi! Before I confirm the quote, could you clarify these points?",
      ...first.map((q,i)=>(i+1)+". "+q),"Thanks!"].join("\n\n") : "",
    remaining:ordered.slice(8),
  };
}

export function outputs(a:Assessment, edits:Record<number,string>, checked:number[], answers:import("./replies").Match[]=[]) {
  const rows=a.items.map((item,id)=>{
    const changed=!!edits[id];
    const label=changed?"You added":item.status==="Confirmed"?"Client said":
      item.status==="Excluded"?"Excluded":"To be confirmed";
    const text=edits[id] || item.statement;
    const evidence=item.quote && (changed || text!==item.quote)
      ? (changed?" · Original context only: ":" · ")+"“"+item.quote+"”":"";
    const line="["+label+"] "+text+evidence;
    const task=item.status==="Confirmed" && ["Deliverable","Feature","Responsibility"].includes(item.category);
    return {id,label,text,line,task,quote:item.quote,changed,done:checked.includes(id)};
  }).filter(row=>row.changed || a.items[row.id].status!=="Earlier wording");
  const answerLines=answers.map(m=>"[Client answered] "+(m.conflict??m.topic)+" · "+m.value+" · Reply"+(m.round?" "+m.round:"")+" “"+m.quote+"”");
  const tasks=rows.filter(row=>row.task);
  const brief=["Project brief",a.status,"",...answerLines,...rows.map(row=>row.line)];
  if(a.blockers.length) brief.push("","Open decisions",...a.blockers.map(b=>"- "+b));
  if(a.exclusions.length) brief.push("","Outside this quote until clarified",...a.exclusions.map(e=>"- "+e));
  const checklist=["Deliverables checklist",...tasks.map(row=>(row.done?"[x] ":"[ ] ")+row.line)];
  return {rows,tasks,answerLines,brief:brief.join("\n"),checklist:checklist.join("\n")};
}
