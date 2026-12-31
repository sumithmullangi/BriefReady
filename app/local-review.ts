import { freshReview as verify } from "./verify.ts";

// Only propose literal spans. The same verifier and assessment run in both modes.
const patterns: [string,RegExp][] = [
  ["Constraint", /\b(?:accepted when|approved when|done when|complete when)\s+[^.!?;\n]{5,}/gi],
  ["Date", /\b(?:\d+\s+din(?:on)?\s+(?:mein|me|ke andar)|kal tak|aaj tak)\b/gi],
  ["Responsibility", /\b(?:(?:product )?(?:photos|images|text|content) (?:main|mai|hum) (?:dunga|dungi|denge|bhejunga|bhejungi)|(?:main|mai|hum) (?:product )?(?:photos|images|text|content) (?:dunga|dungi|denge))\b/gi],
  ["Deliverable", /\b(?:e-?commerce (?:website|site|app|store)|shopping website|online (?:store|shop)|landing page|website|web app|mobile app|logo|brochure|poster|dashboard)\b/gi],
  ["Feature", /\b(?:online payments?|mobile support|mobile responsiveness|mobile[- ]responsive|mobile[- ]friendly|work on mobile|responsive design|customer reviews?|blog|booking|admin panel|shopping cart|checkout|contact form|order tracking|product catalogue|UPI|Razorpay|Stripe|PayPal|bank transfer|COD|cash on delivery|free shipping|pickup|collection only)\b/gi],
  ["Feature", /\b(?:\d{1,3}(?:,\d{3})+|\d+|one|single)[ -](?:pages?|products?|items?|SKUs?)\b/gi],
  ["Constraint", /(?:\bbudget\s*(?:is|of|:|=)?\s*(?:₹|\$|€|£|INR|Rs\.?)?\s*|[₹$€£]\s*|\bINR\s*)\d+(?:[,.]\d+)*(?:k| lakh)?\b/gi],
  ["Date", /\b(?:(?:within|in|by|deadline(?: is)?|launch(?: it)?|due)\s*:?\s*(?:\d+\s*(?:days?|weeks?|months?)|tomorrow|today|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,? \d{4})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?: \d{4})?))\b/gi],
  ["Responsibility", /\b(?:I|we|the client|client)(?:['’]ll| will)? (?:provide|supply|send|write)s? (?:the |all )?(?:product )?(?:photos|images|content|text|copy|descriptions)\b/gi],
];

export function localReview(source:string) {
  const proposals:Parameters<typeof verify>[1]=[];
  const seen = new Set<string>();
  for (const [category, pattern] of patterns) {
    for (const match of source.matchAll(pattern)) {
      const before=source.slice(0,match.index);
      if(category!=="Constraint" && /\b(?:accepted when|approved when|done when|complete when)\s+[^.!?;\n]*$/i.test(before))continue;
      const negative=before.match(/\b(?:no|without|exclude|skip|(?:do not|don['’]t) (?:need|want)) (?:an? )?$/i);
      const uncertain=before.match(/\b(?:maybe|perhaps|might|possibly|shayad|shaayad)\b[^.!?;\n]{0,50}$/i);
      const repeated=source.indexOf(match[0])!==source.lastIndexOf(match[0]);
      const positive=repeated && category==="Feature"
        ? before.match(/\b(?:need|want|include|add|enable|support|require) (?:an? )?$/i) : null;
      const tail=source.slice(match.index!+match[0].length);
      // A launch reference can repeat the noun inside a more specific deliverable.
      if (/^website$/i.test(match[0]) && /\b(?:the|this)\s+$/i.test(before) &&
          /^\s+(?:launched|completed|delivered|ready)\b/i.test(tail) &&
          proposals.some(p=>p.category==="Deliverable" && p.status==="Candidate" &&
            /^(?:e-?commerce|shopping) website$/i.test(p.quote))) continue;
      const suffix=category==="Feature" ? tail.match(/^\s+(?:(?:nahi|nahin|nhi)(?:\s+(?:chahiye|chaiye|chaahiye|hona|karna))?|mat (?:rakho|lagao)|(?:is )?not (?:needed|required)|chahiye|chaiye|chaahiye)\b/i)?.[0] : "";
      const timing=category==="Feature"
        ? tail.slice(suffix?.length??0).match(/^[ \t]+(?:baad[ \t]+me(?:in)?|later)\b/i)?.[0] : "";
      const quote=(uncertain?.[0] ?? negative?.[0] ?? positive?.[0] ?? "")+match[0]+(suffix??"")+(timing??"");
      const excluded=negative || /\b(nahi|nahin|nhi|mat|not)\b/i.test(suffix??"");
      if (seen.has(quote)) continue;
      seen.add(quote);
      const context=before.split(/[.!?;\n]/).at(-1) ?? "";
      const questionable=uncertain || timing || /\b(?:could|might|optional|consider|example|such as|like|existing|already have|if)\b/i.test(context)
        || /^[^.!?;\n]*\?/.test(source.slice(match.index!+match[0].length));
      proposals.push({category,statement:quote,quote,
        status:questionable?"Unclear":excluded?"Excluded":"Candidate"});
    }
  }
  return verify(source,proposals);
}
