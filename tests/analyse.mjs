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
  if (expected === 200) assert.deepEqual(await result.json(), {items:[{...item,status:"Confirmed",start:6,end:15,reason:"Exact quote found"}],rejected:0});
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

