import assert from "node:assert/strict";
import {localReview} from "../app/local-review.ts";
import {assess} from "../app/rules.ts";
import {matchReply,applyReply,currentAnswers} from "../app/replies.ts";
import {outputs,questions} from "../app/outputs.ts";

const review=text=>assess(text,localReview(text));
// A follow-up reference to the launch is not a second deliverable.
const shopRequest = `Hey! I need a modern e-commerce website for my clothing brand.

My budget is ₹35,000. I need mobile responsiveness, online payments, a product catalogue and a contact form.

I'll provide the product photos. I don't need a blog.

Maybe we can add customer reviews later.

I want the website launched within 20 days. Actually, launch tomorrow.

I need a booking feature. No booking feature.

Make it look premium and professional.`;
const shopReply = `Launch in 20 days.
No booking feature.
No customer reviews.
75 products.
5 pages.
I will provide the text.
UPI.
Pickup only.
Accepted when checkout works on mobile.
I will pay for hosting and domain separately.`;
const shopBase = review(shopRequest);
const shopResult = matchReply(shopBase, shopReply);
const shopFinal = applyReply(shopBase, shopResult.matches);
console.log("Shop review",shopBase.blockers.length,shopResult.unmatched,shopFinal.blockers,shopFinal.exclusions);
assert.equal(shopBase.blockers.length,9);
assert.equal(shopResult.matches.length,10);
assert.deepEqual(shopResult.unmatched,[]);
assert.deepEqual(shopFinal.blockers,[]);
assert.deepEqual(shopFinal.exclusions,["modern","premium"]);
assert.equal(shopFinal.status,"Ready to quote with stated exclusions");
assert(shopBase.items.some(i=>i.status==="Confirmed" && i.quote==="mobile responsiveness"));
assert(shopResult.matches.every(m=>shopReply.includes(m.quote)));
const shopDocs = outputs(shopFinal,{},[],shopResult.matches);
assert(!shopDocs.tasks.some(t=>/booking|reviews|hosting/i.test(t.text)));
assert.match(shopDocs.brief,/No customer reviews/);
assert.equal(matchReply(shopBase,"Maybe add booking feature. No customer reviews?").matches.length,0);
assert.equal(matchReply(shopBase,"No customer reviews. Include customer reviews.").matches.length,0);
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
const sample="Mujhe e-commerce website chahiye. Budget ₹25,000 hai. Blog nahi chahiye. Online payments chahiye. Shayad booking baad mein. 15 din mein launch karo. Photos main dunga.";
const hindi=review(sample);
assert.equal(hindi.blockers.length,7);
assert.equal(hindi.items.filter(i=>i.status==="Confirmed").length,5);
assert.ok(hindi.items.some(i=>i.status==="Excluded"&&i.quote==="Blog nahi chahiye"));
const booking=hindi.items.find(i=>i.status==="Unclear"&&/booking/.test(i.quote));
assert.equal(booking.quote,"Shayad booking baad mein");
assert.equal(sample.slice(booking.start,booking.end),booking.quote);
assert.doesNotMatch(outputs(hindi,{},[]).checklist,/booking|blog/i);
assert.ok(hindi.items.some(i=>i.status==="Confirmed"&&i.quote==="15 din mein"));
assert.ok(hindi.items.some(i=>i.status==="Confirmed"&&i.category==="Responsibility"));
assert.equal(review("Blog chahiye. Blog nahi chahiye.").conflicts.length,1);
assert.equal(review("15 din mein launch. Launch tomorrow.").conflicts.length,1);
assert.equal(review("15 din mein launch. Launch in 15 days.").conflicts.length,0);
assert.ok(review("No blog but online payments required.").items.some(i=>i.quote==="online payments"&&i.status==="Confirmed"));
assert.equal(review("Blog is required. Blog is not required.").conflicts.length,1);
console.log("Reply, approval, mixed-language, context and conflict tests passed");

const first={text:reply,answers:matches};
const followUp="75 products. 5 pages. I will provide the text. Accepted when checkout works on mobile.";
const second={text:followUp,answers:matchReply(base,followUp,false).matches};
assert.equal(second.answers.length,4);
const latest=currentAnswers([first,second]);
assert.equal(latest.length,8);
const finalState=applyReply(base,latest);
assert.equal(finalState.blockers.length,0);
assert.equal(finalState.status,"Ready to quote with stated exclusions");
const copied=outputs(finalState,{},[],latest).brief;
assert.match(copied,/Reply 2 “75 products”/);
assert.match(copied,/Reply 1 “UPI”/);
assert.doesNotMatch(copied,/50 products/);
assert.equal(currentAnswers([first]).find(a=>a.topic==="Number of products").value,"50 products");
assert.equal(currentAnswers([{text:"different reply",answers:matches}]).length,0);
assert.equal(matchReply(base,"Accepted when maybe ready",false).matches.length,0);
console.log("Multiple replies, replacement, evidence and rollback passed");

const firstList=outputs(updated,{},[],matches);
const product=firstList.tasks.find(t=>t.text.includes("50 products"));
assert.ok(product);
const userList=outputs(updated,{[product.id]:"Check product count"},[product.id],matches);
assert.match(userList.checklist,/\[x\] \[You added\] Check product count.*50 products/);
const finalList=outputs(finalState,{},[],latest);
assert.match(finalList.checklist,/75 products.*Reply 2/);
assert.match(finalList.checklist,/Payment method · UPI.*Reply 1/);
assert.match(finalList.checklist,/Order fulfilment · Pickup only/);
assert.match(finalList.checklist,/Site structure · 5 pages/);
assert.match(finalList.checklist,/Client supplies written content/);
assert.match(finalList.checklist,/Check acceptance criteria/);
assert.doesNotMatch(finalList.checklist,/50 products|blog|deadline|tomorrow|15 days|budget|hosting|modern/i);
assert.equal(finalList.tasks.length,9);
assert.equal(new Set(finalList.tasks.map(task=>task.id)).size,9);
const positive=matchReply(base,"2A").matches;
assert.match(outputs(applyReply(base,positive),{},[],positive).checklist,/need a blog/);
console.log("Approved task checks passed");

const request="I need an e-commerce website.\nBudget ₹25,000.\nBlog nahi chahiye.\nMaybe add booking later.\nUPI or Stripe.\nLaunch in 15 days.\nAccepted when checkout works on mobile.";
for(const options of ["UPI or Stripe","UPI ya Stripe","PayPal or bank transfer"]){
 const unresolved=review(request.replace("UPI or Stripe",options));
 assert.equal(unresolved.blockers.length,7);
 const payments=unresolved.items.filter(i=>i.statement==="Payment method");
 assert.equal(payments.length,1);
 assert.equal(payments[0].status,"Unclear");
 assert.equal(payments[0].quote,options);
 assert.ok(questions(unresolved).message.includes(options));
 const payment=matchReply(unresolved,options.split(" ")[0]);
 assert.equal(payment.matches.length,1);
 assert.equal(applyReply(unresolved,payment.matches).blockers.length,6);
 assert.equal(matchReply(unresolved,options).matches.length,0);
}
const openStore=review(request);
const decisions=matchReply(openStore,"No booking. UPI. Scope: product catalogue and mobile checkout. 5 pages. I will provide the text. 75 products. Pickup only.");
assert.equal(decisions.matches.length,7);
const resolved=applyReply(openStore,decisions.matches);
assert.equal(resolved.blockers.length,0);
assert.deepEqual(resolved.exclusions,["Hosting and domain costs"]);
assert.doesNotMatch(outputs(resolved,{},[],decisions.matches).checklist,/booking|Stripe/i);
assert.equal(matchReply(openStore,"Maybe booking. Scope: maybe add search.").matches.length,0);
console.log("One payment choice, one answer, seven resolved store decisions passed");
