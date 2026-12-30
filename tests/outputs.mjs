import assert from "node:assert/strict";
import {assess} from "../app/rules.ts";
import {verify} from "../app/verify.ts";
import {outputs,questions} from "../app/outputs.ts";
const source="I need a modern e-commerce website for my clothing brand. My budget is ₹25,000. I need online payments and mobile support. Launch in 15 days. Actually, launch tomorrow. I need a blog. No blog. I'll provide product photos.";
const review=verify(source,[
  ["e-commerce website","Deliverable"],["modern","Other","Unclear"],["25,000","Constraint"],
  ["online payments","Feature"],["mobile support","Feature"],["tomorrow","Date"],
  ["15 days","Date"],["launch tomorrow","Date"],
  ["No blog","Feature","Excluded"],["I'll provide product photos","Responsibility"],["","Decision","Missing"]
].map(([quote,category,status="Candidate"])=>({statement:quote||"Completion deadline",category,status,quote})));
const a=assess(source,review);
assert.equal(a.items[2].quote,"₹25,000");
assert.equal(source.slice(a.items[2].start,a.items[2].end),"₹25,000");
assert.deepEqual(a.items.filter(i=>/tomorrow|15 days/.test(i.quote)).map(i=>i.quote),["launch tomorrow","in 15 days"]);
assert.equal(a.blockers.length,8);
assert.equal(a.blockers.filter(x=>/deadline/i.test(x)).length,1);
const q=questions(a);
assert.match(q.message,/1\. .*15 days.*launch tomorrow/);
assert.match(q.message,/2\. .*need a blog.*No blog/);
assert.match(q.message,/UPI.*gateway/);
assert.equal(q.remaining.length,2);
const d=outputs(a,{2:"Budget ₹30,000"},[0]);
assert.match(d.brief,/You added.*30,000.*Original context only.*25,000/);
assert.match(d.brief,/To be confirmed.*launch tomorrow/);
assert.match(d.checklist,/\[x\] \[Client said\] e-commerce website/);
assert.doesNotMatch(d.checklist,/blog|tomorrow|modern|₹/i);
assert.equal(d.tasks.length,4);
console.log("Output tests passed for duplicate blockers, question priorities, edited brief and checklist");
