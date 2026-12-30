import assert from "node:assert/strict";
import {localReview} from "../app/local-review.ts";
import {assess} from "../app/rules.ts";
import {matchReply,applyReply} from "../app/replies.ts";
import {outputs,questions} from "../app/outputs.ts";

const review=text=>assess(text,localReview(text));
const original="I need a modern e-commerce website for my clothing brand. My budget is ₹25,000. I need online payments and mobile support. Launch in 15 days. Actually, launch tomorrow. I need a blog. No blog. I'll provide product photos.";
const base=review(original);
const reply="Launch in 15 days. No blog. 50 products. UPI. Pickup only.";
const {matches}=matchReply(base,reply);
assert.equal(matches.length,5);
assert.ok(matches.every(m=>reply.includes(m.quote)));
assert.equal(applyReply(base,[]).blockers.length,8);
const updated=applyReply(base,matches);
assert.equal(updated.blockers.length,3);
assert.equal(updated.conflicts.length,0);
assert.equal(base.blockers.length,8);
const brief=outputs(updated,{},[],matches).brief;
assert.match(brief,/\[Client answered\] Deadline .*Launch in 15 days/);
assert.doesNotMatch(brief,/launch tomorrow/i);
assert.doesNotMatch(questions(updated).message,/blog|gateway/i);
assert.equal(matchReply(base,"1A, 2B").matches[1].value,"No blog");
assert.equal(matchReply(base,"1A, 2B",false).matches.length,0);
for(const text of ["Maybe 50 products","Shayad UPI","UPI. Stripe.","1A. 1B.","No blog. Include a blog.","10 products. 20 products.","15 days?","No idea"]) {
  assert.equal(matchReply(base,text).matches.length,0,text);
}
const hindi=review("Mujhe e-commerce website chahiye. Budget ₹25,000 hai. Blog nahi chahiye. Shayad booking baad mein. 15 din mein launch karo. Photos main dunga.");
assert.ok(hindi.items.some(i=>i.status==="Excluded"&&i.quote==="Blog nahi chahiye"));
assert.ok(hindi.items.some(i=>i.status==="Unclear"&&/booking/.test(i.quote)));
assert.ok(hindi.items.some(i=>i.status==="Confirmed"&&i.quote==="15 din mein"));
assert.ok(hindi.items.some(i=>i.status==="Confirmed"&&i.category==="Responsibility"));
assert.equal(review("Blog chahiye. Blog nahi chahiye.").conflicts.length,1);
assert.equal(review("15 din mein launch. Launch tomorrow.").conflicts.length,1);
assert.equal(review("15 din mein launch. Launch in 15 days.").conflicts.length,0);
assert.ok(review("No blog but online payments required.").items.some(i=>i.quote==="online payments"&&i.status==="Confirmed"));
assert.equal(review("Blog is required. Blog is not required.").conflicts.length,1);
console.log("Reply, approval, mixed-language, context and conflict tests passed");
