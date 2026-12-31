import type { Review } from "./verify";

type Item = Review["items"][number];
type Span = {start:number; end:number; quote:string};
type Conflict = {title:string; evidence:Span[]};

function findConflicts(source:string) {
  const conflicts:Conflict[] = [];
  function compare(title:string, pattern:RegExp, value:(match:RegExpMatchArray)=>string) {
    const choices = new Map<string,Span>();
    for (const match of source.matchAll(pattern)) {
      const start = match.index!;
      const key = value(match);
      if (!choices.has(key)) choices.set(key,{start,end:start+match[0].length,quote:match[0]});
    }
    if (choices.size > 1) conflicts.push({title,evidence:[...choices.values()]});
  }
  compare("Deadline", /\b(?:(\d+\s+din(?:on)?\s+(?:mein|me|ke andar)|kal tak|aaj tak)|(?:within|in|by|deadline(?: is)?|launch(?: it)?|complete(?:d)?|due)\s*:?\s*((?:\d+\s*(?:days?|weeks?|months?))|tomorrow|today|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*))\b/gi,
    m=>(m[1]??m[2]).toLowerCase().replace(/\s/g,"").replace(/din(?:on)?(?:mein|me|keandar)$/,"days").replace("kaltak","tomorrow").replace("aajtak","today").replace(/^(\d+)weeks?$/,(_,n)=>Number(n)*7+"days").replace(/days?$/,"days"));
  compare("Budget",/\bbudget\s*(?:is|of|=|:)?\s*((?:₹|\$|inr|rs\.?)?\s*\d[\d,]*(?:\.\d+)?k?)/gi,
    m=>m[1].toLowerCase().replace(/[,\s]/g,"").replace(/^(₹|rs\.?|inr)/,"").replace(/k$/,"000"));
  compare("Page count",/\b(\d+)[ -]+pages?\b/gi,m=>m[1]);
  compare("Product count",/\b(\d{1,3}(?:,\d{3})+|\d+)[ -]+(?:products?|skus?|items?)\b/gi,m=>m[1].replaceAll(",",""));
  for (const feature of ["blog","online payments?","customer reviews?","admin panel","booking"]) {
    const pattern = new RegExp("\\b(no|without|exclude|skip|don['’]t need|do not need|do not want|need|want|add|include|support|require|enable)\\s+(?:an?\\s+)?("+feature+")\\b","gi");
    const suffix="\\b(?:"+feature+")\\s+(?:(?:nahi|nahin|nhi)\\s+)?(?:chahiye|chaiye|chaahiye|(?:is )?(?:not )?(?:needed|required))\\b";
    const both=new RegExp(suffix+"|"+pattern.source+"(?!\\s+(?:nahi|nahin|nhi|is not|not)\\b)","gi");
    compare(feature.replace("?",""),both,m=>/\b(no|without|exclude|skip|don|do not|not|nahi|nahin|nhi)\b/i.test(m[0])?"out":"in");
  }
  return conflicts;
}

export function assess(source:string, review:Review) {
  const conflicts = findConflicts(source);
  const disputedDate = conflicts.some(c=>c.title==="Deadline");
  const items:Item[] = review.items
    .filter(i=>!(disputedDate && i.status==="Missing" && /^(?:project |completion |launch )?(?:deadline|launch date|timeline|completion date)$/i.test(i.statement.trim())))
    .map(item=>{
      if (item.start===null || item.end===null) return {...item};
      const start=item.start, end=item.end;
      // Use the full source phrase for a disputed date, even if the model
      // returned only the number or "tomorrow".
      const span=conflicts.find(c=>c.title==="Deadline")?.evidence
        .find(s=>start>=s.start && end<=s.end);
      if (span && (item.category==="Date" || /\d|tomorrow|today/i.test(item.quote)))
        return {...item,...span,statement:"Deadline",category:"Date"};
      const prefix=/\p{Sc}[ \t]*$/u.exec(source.slice(0,start));
      if (prefix && /^\d/.test(item.quote) && source.slice(start,end)===item.quote)
        return {...item,start:prefix.index,quote:source.slice(prefix.index,end)};
      return {...item};
    })
    .filter((item,id,all)=>item.start===null || item.category!=="Date" ||
      all.findIndex(i=>i.category==="Date" && i.start===item.start && i.end===item.end)===id);
  const conflictIds = new Set<number>();
  function flag(span:Span,statement:string,reason:string,conflict=false) {
    let index = items.findIndex(i=>i.start===span.start && i.end===span.end);
    if (index<0) index=items.push({...span,statement,category:"Other",status:"Unclear",reason})-1;
    if (conflict) conflictIds.add(index);
    items.forEach((item,id)=>{
      if (item.start===null || item.end===null || item.start>=span.end || item.end<=span.start) return;
      if (conflict) conflictIds.add(id);
      if (conflict || item.status==="Confirmed") {
        item.status="Unclear";
        item.reason=reason;
      }
    });
  }
  for (const conflict of conflicts)
    for (const span of conflict.evidence) flag(span,conflict.title,"Possible conflict",true);
  const seen = new Set<string>();
  for (const match of source.matchAll(/\b(modern|asap|quickly|simple|premium|soon|urgent|jaldi|user-friendly|affordable)\b/gi)) {
    const quote=match[0], start=match.index!;
    if (seen.has(quote.toLowerCase())) continue;
    seen.add(quote.toLowerCase());
    flag({quote,start,end:start+quote.length},quote,"Vague wording");
  }
  const confirmed = items.filter(i=>i.status==="Confirmed").map(i=>i.quote).join("\n");
  const required = new Set<number>();
  function need(label:string, topic:RegExp, settled:boolean, blocking=true) {
    if (settled) return;
    let id=items.findIndex(i=>i.status==="Unclear" && i.statement===label);
    if(id<0) id=items.findIndex(i=>i.status==="Missing" && topic.test(i.statement));
    if (id<0) id=items.push({statement:label,category:"Decision",status:"Missing",reason:"To be confirmed",quote:"",start:null,end:null})-1;
    if (blocking) required.add(id);
  }
  const web=/\b(website|site|web app|landing page|web page|online store|e-?commerce)\b/i.test(source);
  const store=/\b(e-?commerce|online (store|shop)|shopping (site|website)|webshop)\b/i.test(source);
  need("Project deliverable",/deliverable|project type/i,items.some(i=>i.status==="Confirmed" && i.category==="Deliverable"));
  need("Scope and features",/scope|features|pages/i,items.some(i=>i.status==="Confirmed" && i.category==="Feature") || /\b(?:\d+|one|single)[ -]pages?\b/i.test(confirmed));
  if (!disputedDate) need("Completion deadline",/deadline|launch date|timeline/i,items.some(i=>i.category==="Date" && i.status==="Confirmed" && /\d|tomorrow|today|kal tak|aaj tak|mon|tue|wed|thu|fri|sat|sun/i.test(i.quote)) || /\bwithin \d+ (days?|weeks?|months?)\b/i.test(confirmed));
  need("Acceptance criteria",/acceptance|definition of done|sign.off/i,/\b(acceptance|accepted when|done when|complete when|sign.off|approved when)\b/i.test(confirmed));
  if (web) {
    need("Pages and site structure",/page|site structure/i,/\b((?:\d+|one|single)[ -]pages?|landing page|pages? include|pages?:)\b/i.test(confirmed));
    need("Who supplies the written content",/copy|written content|product text|content provider/i,/\b(copy|text|descriptions|written content)\b/i.test(confirmed) && items.some(i=>i.category==="Responsibility" && i.status==="Confirmed" && /copy|text|description|content/i.test(i.quote)));
    need("Hosting and domain costs",/hosting|domain/i,/hosting|domain/i.test(confirmed+" "+items.filter(i=>i.status==="Excluded").map(i=>i.quote).join(" ")),false);
  }
  if (store) {
    need("Number of products",/product count|number of products|catalogue size/i,/\b\d+[ -]+(?:products?|items?|skus?)\b/i.test(confirmed));
    need("Shipping or collection method",/delivery method|shipping|collection/i,/\b(pickup|collection only|shiprocket|courier|digital downloads?|flat.rate shipping|free shipping)\b/i.test(confirmed) || items.some(i=>i.status==="Excluded" && /shipping/i.test(i.quote)));
    need("Payment method",/payment|gateway/i,/\b(upi|stripe|razorpay|paypal|cash on delivery|cod|bank transfer)\b/i.test(confirmed) || items.some(i=>i.status==="Excluded" && /payments?/i.test(i.quote)));
  }
  const blockers=conflicts.map(c=>"Resolve conflicting details about "+c.title.toLowerCase());
  const exclusions:string[]=[];
  if (review.rejected) blockers.push("Review unmatched quotes");
  items.forEach((item,id)=>{
    if(item.status==="Missing"&&conflicts.some(c=>
      (c.title==="Page count"&&/^(?:pages and site structure|page count)$/i.test(item.statement))||
      (c.title==="Product count"&&/^(?:number of products|product count)$/i.test(item.statement)))){
      item.status="Earlier wording";
      return;
    }
    if (conflictIds.has(id) || !["Missing","Unclear"].includes(item.status)) return;
    const important=required.has(id) || (item.status==="Unclear" && ["Date","Feature","Constraint","Deliverable"].includes(item.category) && !/^(modern|premium|simple|asap|quickly|soon|urgent)$/i.test(item.quote)) ||
      (item.status==="Missing" && /deadline|scope|budget|acceptance|payment|shipping|page count/i.test(item.statement));
    (important ? blockers : exclusions).push(item.statement);
  });
  return {items,conflicts,blockers:[...new Set(blockers)],exclusions:[...new Set(exclusions)],
    status:blockers.length?"Not ready to quote":exclusions.length?"Ready to quote with stated exclusions":"Ready to start"};
}
