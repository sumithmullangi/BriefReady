import assert from "node:assert/strict";
import {POST} from "../app/api/analyse/route.ts";

const payload=JSON.stringify({synthetic:true,text:"Fictional store"});
const json={"content-type":"application/json"};
const endpoint="http://localhost/api/analyse";
delete process.env.GEMINI_API_KEY;
global.fetch=async()=>assert.fail("No provider call expected");
for(const [body,headers,status] of [
  [payload,{"content-type":"text/plain"},415],
  [payload,{...json,"sec-fetch-site":"cross-site"},403],
  [payload,{...json,"sec-fetch-site":"same-site"},403],
  [payload,{...json,"sec-fetch-site":"same-origin"},503],
  [payload,{...json,"content-length":"41000"},413],
  [" ".repeat(40001)+payload,json,413],
  ["₹".repeat(14000),json,413],
  [new Uint8Array([255]),json,400],
  ["{",json,400],
  [JSON.stringify({text:"Fictional store",synthetic:false}),json,400]
]){
  const response=await POST(new Request(endpoint,{method:"POST",headers,body}));
  assert.equal(response.status,status);
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.doesNotMatch(await response.text(),/Fictional store|GEMINI_API_KEY|\.env/);
}
console.log("10 input boundary, opt-in and response privacy checks passed");
