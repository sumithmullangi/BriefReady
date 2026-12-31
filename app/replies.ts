import type { assess } from "./rules";
import {invalidDecision} from "./decision-values.ts";
type Assessment = ReturnType<typeof assess>;
export type Match = {topic:string; quote:string; value:string; ids:number[]; conflict?:string; round?:number};
export type Round = {text:string; answers:Match[]};

// A later approval replaces only its own topic. Undo exposes the previous answer.
export function currentAnswers(rounds: Round[]) {
  const latest = new Map<string,Match>();
  rounds.forEach(({text,answers},index)=>{
    for (const answer of answers) {
      if (!answer.quote.trim() || !text.includes(answer.quote)) continue;
      latest.set(answer.topic,{...answer,round:index+1});
    }
  });
  return [...latest.values()];
}

const direct: [RegExp, RegExp][] = [
  [/acceptance|definition of done|sign.off/i,/^(?:accepted when|done when|approve when|acceptance criteria:)\s+(?!.*\b(?:maybe|possibly|might|unsure|tbd|shayad|later|not sure)\b)[^?]{5,}$/i],
  [/deadline|launch date|timeline/i, /^(?:(?:launch|deliver|deadline|due)(?: is)?\s*)?(?:(?:in|within|by)\s*)?(?:tomorrow|kal tak|aaj tak|\d+\s*(?:days?|weeks?|din)(?: mein)?|\d{1,2} (?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?: \d{4})?)$/i],
  [/blog/i,/^(?:(?:no|skip|include|add|need|exclude) (?:a )?blog|blog (?:nahi |nahin )?chahiye)$/i],
  [/product count|number of products|catalogue size/i,/^(?:\d+|\d{1,3}(?:,\d{3})+)\s*(?:products?|items?|skus?)(?: hain)?$/i],
  [/\bbooking\b/i,/^(?:(?:no|skip|include|add|exclude) booking(?: feature)?|booking (?:nahi |nahin )?chahiye)$/i],
  [/\bcustomer reviews?\b/i,/^(?:no|skip|include|add|exclude) customer reviews?(?: feature)?$/i],
  [/^hosting and domain costs$/i,/^(?:i|we)(?: will|['’]ll) pay for (?:the )?(?:hosting and domain|domain and hosting)(?: fees| costs)? separately$/i],
  [/^scope and features$/i,/^(?:scope|launch features):\s+(?!.*\b(?:maybe|might|if|or|optional|shayad|later|tbd|unsure|not sure)\b)[^?]{4,}$/i],
  [/payment|gateway/i,/^(?:use |pay by )?(?:upi|razorpay|stripe|paypal|cash on delivery|cod|bank transfer)(?: only| chahiye| se payment)?$/i],
  [/shipping|collection|delivery method/i,/^(?:pickup only|collection only|free shipping|shiprocket|manual shipping|courier)$/i],
  [/page count|pages and site structure/i,/^\d+ pages?$/i],
  [/budget/i,/^(?:budget (?:is )?)?(?:₹|\$|inr ?|rs ?)\s*\d[\d,]*(?:k)?$/i],
  [/written content|product text|content provider/i,/^(?:i|we)(?: will|['’]ll) (?:supply|write|provide) (?:the )?(?:text|copy|content|product descriptions)$/i]
];

// Match whole clauses only. Unrecognised or competing answers stay open.
export function matchReply(base:Assessment, reply:string, numbered=true) {
  const found:Match[]=[];
  const topics=[...base.blockers,...base.exclusions];
  const fragments=reply.split(/[;\n!]+|\.(?!\d)/).flatMap(line=>
    /\b(?:maybe|perhaps|possibly|unsure|not sure|shayad|might|tbd|or|ya|no(?=,))\b|\?/i.test(line)
      ? [line] : line.split(/,(?!\d{3}\b)/)
  ).map(x=>x.trim()).filter(Boolean);
  const unmatched:string[]=[];
  for(const quote of fragments) {
    if(invalidDecision(quote)) { unmatched.push(quote); continue; }
    const code=numbered && quote.match(/^([1-8])\s*([a-z])$/i);
    let matched=false;
    for (const topic of topics) {
      const ci=base.conflicts.findIndex(c=>topic==="Resolve conflicting details about "+c.title.toLowerCase());
      const conflict=base.conflicts[ci];
      const choice=code && ci===Number(code[1])-1 ? conflict?.evidence[code[2].toUpperCase().charCodeAt(0)-65] : undefined;
      if(choice && invalidDecision(choice.quote))continue;
      if (!choice && !direct.some(([label,value])=>label.test(topic)&&value.test(quote))) continue;
      const ids:number[]=[];
      base.items.forEach((item,id)=>{
        if (conflict ? conflict.evidence.some(s=>item.start!==null && item.end!==null && item.start<s.end && item.end>s.start)
          : item.statement===topic && ["Missing","Unclear"].includes(item.status)) ids.push(id);
      });
      if (!ids.length) continue;
      found.push({topic,quote,value:choice?.quote??quote,ids,conflict:conflict?.title});
      matched=true;
    }
    if(!matched) unmatched.push(quote);
  }
  const ambiguous=found.filter(m=>found.some(other=>other.topic===m.topic && other.value.toLowerCase()!==m.value.toLowerCase()));
  const matches=found.filter((m,i)=>!ambiguous.includes(m)&&found.findIndex(x=>x.topic===m.topic)===i);
  return {matches,unmatched:[...new Set([...unmatched,...ambiguous.map(m=>m.quote)])]};
}

export function applyReply(base:Assessment, answers:Match[]) {
  const open=(topic:string)=>!answers.some(m=>m.topic===topic);
  const blockers=base.blockers.filter(open);
  const exclusions=base.exclusions.filter(open);
  const conflicts=base.conflicts.filter(c=>!answers.some(m=>m.conflict===c.title));
  const items=base.items.map((item,id)=>answers.some(m=>m.ids.includes(id))
    ? {...item,status:"Earlier wording",reason:"Resolved by client reply"} : item);
  return {...base,items,blockers,exclusions,conflicts,
    status:blockers.length?"Not ready to quote":exclusions.length?"Ready to quote with stated exclusions":"Ready to start"};
}
