import assert from "node:assert/strict";
import {localReview} from "../app/local-review.ts";
import {assess} from "../app/rules.ts";
import {outputs,questions} from "../app/outputs.ts";
const source="I need a modern e-commerce website for my clothing brand. My budget is ₹25,000. I need online payments and mobile support. Launch in 15 days. Actually, launch tomorrow. I need a blog. No blog. I'll provide product photos.";
const review=localReview(source);
const result=assess(source,review);
assert.equal(result.blockers.length,8);
assert.equal(result.conflicts.length,2);
assert.equal(result.status,"Not ready to quote");
for(const i of result.items.filter(i=>i.status==="Confirmed")) assert.equal(source.slice(i.start,i.end),i.quote);
const docs=outputs(result,{},[0]);
assert.equal(docs.tasks.length,4);
assert.match(docs.checklist,/\[x\] \[Client said\] e-commerce website/);
assert.doesNotMatch(docs.checklist,/blog|tomorrow/i);
assert.match(docs.brief,/₹25,000/);
assert.match(questions(result).message,/15 days.*tomorrow/);
const other="I need a website ASAP. No online payments. Maybe add booking later. Deadline is 15 January 2027.";
const a=assess(other,localReview(other));
assert.ok(a.items.some(i=>i.quote==="No online payments" && i.status==="Excluded"));
assert.ok(a.items.some(i=>i.quote.includes("booking") && i.status==="Unclear"));
assert.ok(a.items.some(i=>i.category==="Date" && i.status==="Confirmed"));
assert.ok(a.items.some(i=>i.quote==="ASAP" && i.status==="Unclear"));
assert.equal(assess("hello",localReview("hello")).status,"Not ready to quote");
console.log("Local mode checks passed");

for(const question of ["Booking?","UPI or Stripe.","Agar budget allows, booking chahiye.","We might need a blog.","Pickup ya free shipping."]){
  const review=localReview(question);
  assert.ok(review.items.length>0 && review.items.every(i=>i.status==="Unclear"),question);
}
const accepted="Accepted when checkout works on mobile.";
assert.equal(localReview(accepted).items[0].quote,accepted.slice(0,-1));
assert.ok(!assess(accepted,localReview(accepted)).blockers.includes("Acceptance criteria"));
console.log("Questions, conditional scope, alternative choices and explicit acceptance criteria passed");
