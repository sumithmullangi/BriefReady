import assert from "node:assert/strict";
import { POST } from "../app/api/analyse/route.ts";

const call = (text = "Build a website", synthetic = true) =>
  POST(new Request("http://localhost/api/analyse", {
    method: "POST", headers: {"content-type":"application/json"},
    body: JSON.stringify({text, synthetic}),
  }));

delete process.env.GEMINI_API_KEY;
assert.equal((await call(" ")).status, 400);
assert.equal((await call("a".repeat(6001))).status, 400);
assert.equal((await call("test", false)).status, 400);
assert.equal((await call()).status, 503);
process.env.GEMINI_API_KEY = "fake-test-key";
let time = Date.now();
Date.now = () => time;
const item = {statement:"Website", category:"Deliverable", status:"Candidate", quote:"a website"};
for (const [raw, expected] of [
  ["invalid", 502],
  [JSON.stringify({items:[{...item,status:"Confirmed"}]}), 502],
  [JSON.stringify({items:[{...item,quote:""}]}), 502],
  [JSON.stringify({items:[item]}), 200],
]) {
  time += 6000;
  global.fetch = async () => Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:raw}]}}]});
  const result = await call();
  assert.equal(result.status, expected);
  if (expected === 200) assert.deepEqual(await result.json(), {items:[{...item,statement:"a website",status:"Confirmed",start:6,end:15,reason:"Exact quote found"}],rejected:0});
}
assert.equal((await call()).status,429);
time += 6000;
global.fetch = async () => new Response(null,{status:429});
assert.equal((await call()).status,429);
time += 6000;
global.fetch = async (_, options) => {
  const schema = JSON.parse(options.body).generationConfig.responseJsonSchema;
  assert.equal(schema.properties.items.maxItems, undefined);
  const text = JSON.stringify({items: Array(41).fill(item)});
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text}]}}]});
};
const oversized = await call();
assert.equal(oversized.status, 502);
assert.match((await oversized.json()).error, /Incomplete/);
time += 6000;
global.fetch = async () => Response.json({error:{message:"schema too complex"}},{status:400});
assert.match((await (await call()).json()).error, /output schema/);
console.log("12 route cases passed with no external requests");


async function simulate(source,items){
  time+=6000;
  const raw=JSON.stringify({items});
  global.fetch=async()=>Response.json({candidates:[{finishReason:"STOP",content:{parts:[
    {thought:true,text:"not part of the answer"},{text:raw.slice(0,5)},{text:raw.slice(5)}
  ]}}]});
  return call(source);
}
const source="Budget ₹25,000. Blog nahi chahiye. UPI or Stripe. Launch in 15 days.";
const budget={...item,category:"Constraint",statement:"Budget ₹90,000",quote:"25,000"};
const feature={...item,category:"Feature",statement:"Blog",quote:"Blog"};
const mixed=await simulate(source,[budget,budget,feature,{...feature,quote:"UPI"},{...feature,quote:"invented"}]);
assert.equal(mixed.status,200);
const checked=await mixed.json();
assert.equal(checked.rejected,1);
assert.equal(checked.items.filter(i=>i.quote.includes("25,000")).length,1);
assert.ok(!JSON.stringify(checked).includes("90,000"));
assert.ok(checked.items.some(i=>i.status==="Excluded"&&i.quote==="Blog nahi chahiye"));
assert.ok(checked.items.some(i=>i.status==="Confirmed"&&i.quote==="in 15 days"));
assert.equal(checked.items.filter(i=>/UPI|Stripe/.test(i.quote)&&i.status==="Confirmed").length,0);
for(const i of checked.items)assert.equal(source.slice(i.start,i.end),i.quote);
assert.equal((await simulate(source,[{...feature,quote:"",status:"Missing"}])).status,502);
assert.equal((await simulate(source,[{...feature,quote:"no such words"}])).status,502);
time+=6000;
global.fetch=async()=>{throw new Error("private provider details")};
assert.deepEqual(await (await call()).json(),{error:"Could not connect to Gemini."});
console.log("Split JSON, source wording, omitted dates, exclusions, alternatives and fallback checks passed");
const criterion="Accepted when checkout works on mobile";
const answer=await simulate(criterion+".",[{...feature,statement:"checkout",quote:"checkout works on mobile"}]);
const outcome=await answer.json();
assert.equal(outcome.items[0].quote,criterion);
assert.equal(outcome.items[0].category,"Constraint");
assert.equal(outcome.items.length,1);
console.log("Clipped acceptance wording restored from original request");
const fullChoice=await simulate(source,[budget,{...feature,quote:"UPI or Stripe",status:"Unclear"},{...feature,status:"Missing",quote:"",statement:"Payment method"}]);
const paymentItems=(await fullChoice.json()).items.filter(i=>i.statement==="Payment method" || /UPI|Stripe/.test(i.quote));
assert.equal(paymentItems.length,1);
assert.equal(paymentItems[0].quote,"UPI or Stripe");
assert.equal(paymentItems[0].status,"Unclear");
console.log("Payment alternatives deduplicated even with a model-generated missing decision");

for (const [retryAfter, recover, expectedCalls] of [["0",true,2],["0",false,2],["60",false,1]]) {
  time += 6000;
  let calls = 0;
  global.fetch = async () => {
    calls++;
    if (calls===1 || !recover) return new Response(null,{status:503,headers:{"Retry-After":retryAfter}});
    const text=JSON.stringify({items:[item]});
    return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text}]}}]});
  };
  const result=await call();
  assert.equal(result.status,recover?200:503);
  assert.equal(calls,expectedCalls);
}
