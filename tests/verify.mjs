import assert from "node:assert/strict";
import {verify} from "../app/verify.ts";

const cases = [
  ["Build a site","a shop",null],
  ["Build a site","a Site",null],
  ["Build a site","Build ... site",null],
  ["Build a site"," ",null],
  ["websites","site",null],
  ["My budget is ₹25,000","₹25,000","Confirmed"],
  ["🎨 Build a website","website","Confirmed"],
  ["modern e-commerce website","modern e-commerce website","Unclear"],
  ["modern e-commerce website","e-commerce website","Confirmed"],
  ["I don't need a blog","blog","Unclear"],
  ["I don't need a blog","I don't need a blog","Excluded","Excluded"],
  ["Maybe add customer reviews later","customer reviews","Unclear"],
  ["No blog. Add a blog.","blog","Unclear"],
  ["Build a site","","Missing","Missing"],
  ["Need it ASAP","ASAP","Unclear"],
];
for(const [text,quote,expected,status="Candidate"] of cases) {
  const {items,rejected} = verify(text,[{quote,status,category:"Feature",statement:quote || "Pages"}]);
  assert.equal(rejected,expected===null ? 1 : 0,text);
  assert.equal(items[0]?.status ?? null,expected,text);
  if(items[0]?.status==="Confirmed") {
    assert.equal(text.slice(items[0].start,items[0].end),quote);
  }
}
console.log(cases.length,"verification cases passed");
