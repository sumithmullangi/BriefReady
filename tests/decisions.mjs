import assert from "node:assert/strict";
import { localReview } from "../app/local-review.ts";
import { assess } from "../app/rules.ts";
import { matchReply,applyReply } from "../app/replies.ts";
import { outputs } from "../app/outputs.ts";

const review=s=>assess(s,localReview(s));
const base=review("I need an e-commerce website.");
for(const bad of ["0 pages","0 products","0 days","31 Feb 2027","29 Feb 2027","31 April","Maybe, 50 products","50 products, maybe 75 products","No, 5 pages","UPI or Stripe","5 pages?"]){
  assert.equal(matchReply(base,bad).matches.length,0,bad);
}
for(const good of ["29 Feb 2028","1,000 products","75 products","5 pages","15 din mein","Launch in 20 days"]){
  assert.equal(matchReply(base,good).matches.length,1,good);
}
for(const date of ["by 31 Feb 2027","by April 31","in 0 days"]){
  const a=review("Website. Launch "+date+".");
  assert.equal(a.items.some(i=>i.category==="Date"&&i.status==="Confirmed"),false,date);
  const fixed=applyReply(a,matchReply(a,"Launch in 12 days").matches);
  assert.ok(!fixed.blockers.some(t=>t.includes(date)||/deadline/i.test(t)),date);
}
const store=review("Online store. 50 products. Actually 75 products. 5 pages. 6 pages.");
assert.equal(store.conflicts.length,2);
assert.doesNotMatch(outputs(store,{},[]).checklist,/50 products|75 products|5 pages|6 pages/);
const choices=matchReply(store,"75 products. 6 pages.").matches;
assert.equal(choices.length,2);
const settled=applyReply(store,choices);
assert.ok(!settled.blockers.some(b=>/product count|page count|number of products|site structure/i.test(b)));
assert.match(outputs(settled,{},[],choices).checklist,/75 products/);
assert.equal(review("Online shop. 1,000 products.").items.some(i=>i.quote==="1,000 products"&&i.status==="Confirmed"),true);
console.log("Quantity conflicts, ambiguous replies and calendar validation passed");

const repeated=review("Website. 5 pages. 5 pages.");
assert.equal(repeated.blockers.filter(t=>/page/i.test(t)).length,1);
assert.equal(matchReply(repeated,"5 pages").matches.length,1);
assert.equal(review("Online shop. 5 items. Actually 12 items.").conflicts.length,1);
