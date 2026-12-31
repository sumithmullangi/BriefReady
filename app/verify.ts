import {invalidDecision} from "./decision-values.ts";

type Proposal = {
  category: string;
  statement: string;
  status: "Candidate" | "Missing" | "Excluded" | "Unclear";
  quote: string;
};

const vague = /\b(modern|simple|quickly|asap|premium|soon|urgent|jaldi|jaldi se)\b/i;
const tentative = /\b(maybe|possibly|might|perhaps|optional|later|if possible|not sure|may want|may need|may add|thinking about|possibly|considering|shayad|shaayad|baad me(?:in)?|ho sakta hai|dekhte hain|agar)\b/i;
const negative = /\b(no|never|not|nahi|nahin|nhi|mat|without|exclude|skip|avoid|don['’]t|doesn['’]t|won['’]t|can['’]t)\b/i;
const word = /[\p{L}\p{N}\p{M}]/u;

function check(source: string, item: Proposal) {
  const { category, statement, quote } = item;
  const base = {category, statement};
  if (item.status === "Missing")
    return {...base, status: "Missing", quote: "", start: null, end: null, reason: "To be confirmed"};

  const start = source.indexOf(quote);
  const end = start + quote.length;
  const clipped = (word.test(source[start-1] ?? "") && word.test(quote[0] ?? "")) ||
    (word.test(source[end] ?? "") && word.test(quote.at(-1) ?? ""));
  if (start < 0 || !word.test(quote) || clipped) return null;

  // Keep the original UTF-16 offsets for textarea selection. Never guess which
  // occurrence was intended if identical wording appears in multiple places.
  const evidence = {...base, quote: source.slice(start,end), start, end};
  const unclear = (reason: string) => ({...evidence, status: "Unclear", reason});
  if (source.indexOf(quote, start + 1) >= 0)
    return {...unclear("Repeated phrase. Check each occurrence."), start: null, end: null};
  const before = source.slice(0,start).split(/[.!?;\n]/).at(-1) ?? "";
  const after = source.slice(end).split(/[.!?;\n]/)[0];
  // Separate contrast clauses while keeping qualifiers attached to their own quote.
  const boundary = /\b(?:but|however|lekin|magar)\b/i;
  const sentence = (before.split(boundary).at(-1) ?? "") + quote + after.split(boundary)[0];
  if (item.status === "Unclear") return unclear("Needs clarification");
  if (tentative.test(sentence)) return unclear("Tentative wording");
  if (/\b(?:not only|not sure|no longer excluded|not without|nahi pata)\b/i.test(sentence)) return unclear("Check the wording");
  if (item.status === "Excluded")
    return negative.test(quote) ? {...evidence, status:"Excluded", reason:"Exclusion quoted"} :
      unclear("Check the exclusion");
  if (negative.test(sentence)) return unclear("Check the surrounding negation");
  if (vague.test(quote) || vague.test(statement)) return unclear("Vague wording");
  return {...evidence, status:"Confirmed", reason:"Exact quote found"};
}

export function verify(source: string, proposals: Proposal[]) {
  const items = proposals.map(item => check(source, item)).filter(item => item !== null);
  return {items, rejected: proposals.length - items.length};
}
export type Review = ReturnType<typeof verify>;

/** Extra checks on new reviews only. Saved evidence keeps its original offsets. */
export function freshReview(source:string, proposals:Proposal[]) {
  const result=verify(source,proposals);
  for(const item of result.items){
    // Repeated wording still needs confirmation, but one targeted reply should resolve it.
    if(item.status==="Unclear" && item.start===null && item.quote){
      if(/^\d+[ -]pages?$/i.test(item.quote))item.statement="Pages and site structure";
      if(/^[\d,]+[ -](?:products?|skus?|items?)$/i.test(item.quote))item.statement="Number of products";
      if(item.category==="Date")item.statement="Completion deadline";
    }
    if(item.status!=="Confirmed" || item.start===null || item.end===null)continue;
    const left=source.slice(0,item.start).split(/[!?;\n]|\.(?!\d)|\b(?:but|however|lekin|magar)\b/i).at(-1)??"";
    const right=source.slice(item.end).split(/[!?;\n]|\.(?!\d)|\b(?:but|however|lekin|magar)\b/i)[0];
    const clause=left+item.quote+right;
    if(invalidDecision(item.quote)||(/[-−]$/.test(left)&&/^\d/.test(item.quote))){
      item.status="Unclear";
      item.reason="Check the date or quantity";
      if(item.category==="Date") item.statement="Completion deadline";
      else if(/\bpages?\b/i.test(item.quote))item.statement="Pages and site structure";
      else if(/\b(?:products?|skus?|items?)\b/i.test(item.quote))item.statement="Number of products";
      continue;
    }
    const partialNumber=(/^\d/.test(item.quote)&&/\d[,.]$/.test(left)) ||
      (/\d$/.test(item.quote)&&/^[,.]\d/.test(right));
    const conditional=/\b(?:if|might|could|possibly|considering|depending on|provided that|unless|maybe|optional|shayad|shaayad|agar|ho sakta|pata nahi)\b/i.test(clause);
    const question=/^[^.!?;\n]*\?/.test(source.slice(item.end)) || item.quote.includes("?");
    const alternatives=/\b(?:or|ya)\b/i.test(clause);
    if(partialNumber||conditional||question||alternatives){
      item.status="Unclear";
      item.reason=partialNumber?"Incomplete number":alternatives?"Alternatives need a decision":
        question?"Question, not a commitment":"Conditional wording";
    }
  }
  // Keep one exact span for a choice, even when extraction split the options.
  const payment=/\b(?:upi|stripe|razorpay|paypal|cash on delivery|cod|bank transfer)(?:[ \t]+(?:or|ya)[ \t]+(?:upi|stripe|razorpay|paypal|cash on delivery|cod|bank transfer))+\b/gi;
  for(const match of source.matchAll(payment)){
    const start=match.index!,end=start+match[0].length;
    const overlaps=(item:Review["items"][number])=>item.start!==null && item.end!==null && item.start<end && item.end>start;
    if(!result.items.some(overlaps) || result.items.some(i=>overlaps(i) && i.status==="Excluded"))continue;
    const [choice]=verify(source,[{category:"Feature",statement:"Payment method",status:"Unclear",quote:match[0]}]).items;
    if(!choice)continue;
    result.items=result.items.filter(i=>!(overlaps(i) && i.start!==null && i.end!==null && i.start>=start && i.end<=end) &&
      !(i.status==="Missing" && /^(?:online )?payment (?:method|gateway|provider)$/i.test(i.statement.trim())));
    if(!result.items.some(i=>i.statement==="Payment method" && i.quote===choice.quote))
      result.items.push({...choice,reason:"Choose one payment method"});
  }
  return result;
}
