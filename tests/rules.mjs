import assert from "node:assert/strict";
import {assess} from "../app/rules.ts";
import {verify} from "../app/verify.ts";

const run=(source,rows=[])=>assess(source,verify(source,rows.map(([quote,category])=>({quote,statement:quote,category,status:"Candidate"}))));
const store=run("A modern e-commerce website ASAP. Within 15 days.",[["e-commerce website","Deliverable"],["Within 15 days","Date"]]);
for(const label of ["Number of products","Shipping or collection method","Payment method","Acceptance criteria"])
  assert.ok(store.blockers.includes(label));
assert.ok(!store.blockers.includes("Completion deadline"));
assert.equal(store.status,"Not ready to quote");
assert.deepEqual(store.exclusions.slice(0,2),["modern","ASAP"]);
for (const [source,title] of [
  ["Launch in 15 days. Launch tomorrow.","Deadline"],
  ["Budget is ₹25,000. Budget is ₹30,000.","Budget"],
  ["Need a blog. No blog.","blog"],
  ["Build 5 pages and then 6 pages.","Page count"],
]) {
  const data=run(source);
  assert.equal(data.conflicts[0]?.title,title);
  for(const span of data.conflicts[0].evidence)
    assert.equal(source.slice(span.start,span.end),span.quote);
}
assert.equal(run("Within 2 weeks. In 14 days.").conflicts.length,0);
assert.equal(run("Budget ₹25,000. Budget is 25000.").conflicts.length,0);
const contradiction=run("Launch in 10 days. Launch tomorrow.",[["10 days","Date"],["tomorrow","Date"]]);
assert.ok(!contradiction.items.some(i=>i.status==="Confirmed"));
const rows=[["logo","Deliverable"],["vector artwork","Feature"],["within 5 days","Date"],["accepted when SVG opens","Constraint"]];
const source="A logo with vector artwork within 5 days, accepted when SVG opens.";
assert.equal(run(source,rows).status,"Ready to start");
assert.equal(run(source+" Modern.",rows).status,"Ready to quote with stated exclusions");
assert.equal(run(source,[...rows,["phantom","Date"]]).status,"Not ready to quote");
console.log("Readiness, exclusions, store checklist, conflicts and evidence checks passed");
