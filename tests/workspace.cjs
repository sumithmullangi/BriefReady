const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try{
 for(const width of [1100,375]){
 const page=await browser.newPage({viewport:{width,height:740}});
 page.setDefaultTimeout(5000);
 const source="I need a modern e-commerce website. My budget is ₹25,000. Launch in 15 days. Launch tomorrow.";
 const items=[["Confirmed","e-commerce website"],["Unclear","modern"],["Confirmed","₹25,000"],["Missing",""]].map(([status,quote])=>({statement:quote||"Deadline",quote,status,category:quote==="₹25,000"?"Constraint":"Feature",reason:"To be confirmed",start:quote?source.indexOf(quote):null,end:quote?source.indexOf(quote)+quote.length:null}));
 await page.route("**/api/analyse",route=>route.fulfill({json:{items,rejected:0}}));
 await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.lastCopied=text}}}));
 await page.goto("http://127.0.0.1:3120/");
 await page.waitForLoadState("networkidle");
 await page.locator("textarea").fill(source);
 await page.getByRole("checkbox").check();
 await page.getByText("Analyse request").click();
 assert.equal(await page.getByLabel("Readiness").getByRole("heading").first().innerText(),"Not ready to quote");
 const summary=await page.getByLabel("Readiness").innerText();
 assert.match(summary,/Number of products/);
 await page.getByLabel("Readiness").getByRole("button",{name:/Launch tomorrow/i}).click();
 assert.equal(await page.locator("mark").textContent(),"Launch tomorrow");
 await page.locator(".trace").nth(2).click();
 assert.equal(await page.locator("mark").textContent(),"₹25,000");
 assert.equal(await page.locator("aside p").textContent(),source);
 assert.ok(await page.locator("mark").evaluate(el=>el.getBoundingClientRect().top>=0 && el.getBoundingClientRect().bottom<=innerHeight));
 await page.getByText("Return to point 3").click();
 await page.getByLabel("Edit point 3").click();
 await page.locator("textarea").fill("₹30,000");
 await page.getByText("Save",{exact:true}).click();
 assert.match(await page.locator("#point-2 .badge").innerText(),/You added/);
 assert.equal(await page.locator("aside p").textContent(),source);
 assert.equal(await page.getByLabel("Readiness").innerText(),summary);
 await page.getByText("Restore original").click();
 assert.match(await page.locator("#point-2 .badge").innerText(),/Confirmed/);
 await page.locator(".filter").filter({hasText:"Missing"}).click();
 assert.ok(await page.locator("article").count() >= 4);
 assert.ok((await page.locator("article .badge").allTextContents()).every(label=>label.includes("Missing")));
 assert.equal(await page.locator("mark").count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const tab=name=>page.getByRole("navigation").getByText(name,{exact:true}).click();
 const copy=async name=>{
   await page.getByRole("button",{name:"Copy "+name,exact:true}).click();
   await page.getByText("Copied to clipboard").waitFor();
   return page.evaluate(()=>window.lastCopied);
 };
 await tab("Questions");
 assert.match(await page.getByLabel("Client message").inputValue(),/15 days.*tomorrow/);
 await page.getByLabel("Client message").fill("Can you confirm the date?");
 assert.equal(await copy("questions"),"Can you confirm the date?");
 await tab("Brief");
 await page.getByLabel("Edit ₹25,000").click();
 await page.getByLabel("Your wording").fill("Budget ₹30,000");
 await page.getByText("Save",{exact:true}).click();
 assert.match(await copy("brief"),/You added.*30,000.*25,000/);
 await tab("Checklist");
 await page.getByLabel("Complete e-commerce website").check();
 assert.match(await copy("checklist"),/\[x\] \[Client said\] e-commerce website/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await tab("Questions");
 assert.equal(await page.getByLabel("Client message").inputValue(),"Can you confirm the date?");
 await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error("denied")};});
 await page.getByText("Copy questions").click();
 await page.getByText(/Clipboard unavailable/).waitFor();
 page.once("dialog",dialog=>dialog.accept());
 await page.getByText("Back to input",{exact:false}).click();
 assert.equal(await page.locator("textarea").inputValue(),source);
 await page.unroute("**/api/analyse");
 let calls=0;
 await page.route("**/api/analyse",route=>{
   calls++;
   return route.fulfill({status:429,json:{error:"quota"}});
 });
 await page.getByText("Use rules only").click();
 await page.getByText("Rules-only review").waitFor();
 assert.equal(calls,0);
 await tab("Checklist");
 await page.getByLabel("Complete e-commerce website").check();
 await page.getByText("Copy checklist").click();
 assert.match(await page.locator("textarea").inputValue(),/\[x\] \[Client said\] e-commerce website/);
 page.once("dialog",dialog=>dialog.accept());
 await page.getByText("Back to input",{exact:false}).click();
 await page.getByText("Analyse request").click();
 await page.getByText(/Request limit reached/).waitFor();
 assert.equal(calls,1);
 assert.equal(await page.locator("aside p").textContent(),source);
 await tab("Questions");
 assert.match(await page.getByLabel("Client message").inputValue(),/15 days.*tomorrow/);
 await tab("Brief");
 await page.getByText(/budget is ₹25,000/i).first().waitFor();
 await page.getByText("Back to input",{exact:false}).click();
 await page.unroute("**/api/analyse");
 await page.route("**/api/analyse",route=>route.abort());
 await page.getByText("Analyse request").click();
 await page.getByText(/failed or timed out/).waitFor();
 assert.equal(await page.locator("aside p").textContent(),source);
 console.log(width,"passed"); await page.close();
 }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});





