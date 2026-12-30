const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try {
 const page=await browser.newPage();
 page.setDefaultTimeout(5000);
 const calls=[];
 let offline=true,project=null,stale=false;
 let writes=0,link=null;
 const versions=[];
 const token="12345678-1234-4321-a234-123456789abc";
 await page.route("https://briefreadytest.supabase.co/**",route=>{
   const req=route.request();
   const path=new URL(req.url()).pathname.split("/").at(-1);
   calls.push(path);
   if(offline) return route.abort();
   if(path==="brief_links"){
     if(req.method()==="POST"){
       const body=req.postDataJSON();
       assert.deepEqual(Object.keys(body).sort(),["body","project_id","revision"]);
       assert.ok(!body.body.includes("private-test-marker"));
       link={...body,token,revoked:false,expires_at:new Date(Date.now()+60000).toISOString()};
       return route.fulfill({status:201,body:""});
     }
     if(req.method()==="PATCH"){
       link.revoked=true;
       return route.fulfill({json:{token}});
     }
     return route.fulfill({json:link?[link]:[]});
   }
   if(path==="brief_versions"){
     const params=new URL(req.url()).searchParams;
     assert.equal(params.get("project_id"),"eq.sample");
     assert.equal(req.method(),"GET");
     const revision=params.get("revision");
     return route.fulfill({json:revision?versions.find(v=>"eq."+v.revision===revision):versions});
   }
   if(path==="briefready_projects"){
     const url=new URL(req.url());
     const method=req.method();
     assert.equal(method==="POST" || url.searchParams.get("owner_id")==="eq.test",true);
     if(method==="POST" || method==="PATCH"){
       writes++;
       if(method==="PATCH")assert.equal(url.searchParams.get("revision"),"eq."+project.revision);
       if(stale) return route.fulfill({json:[]});
       if(project)versions.unshift(project);
       const data=req.postDataJSON();
       assert.equal(data.owner_id,"test");
       project={id:"sample",updated_at:new Date().toISOString(),revision:1,...data};
       return route.fulfill({json:[project]});
     }
     if(method==="DELETE"){
       project=null;
       return route.fulfill({json:{id:"sample"}});
     }
     return route.fulfill({json:url.searchParams.has("id")?project:project?[project]:[]});
   }
   const user={id:"test",email:"demo@example.test",app_metadata:{},user_metadata:{}};
   const body=path==="token"?{access_token:"fictional",refresh_token:"fictional",token_type:"bearer",expires_in:3600,user}:user;
   return route.fulfill({json:body,headers:{"access-control-allow-origin":"*"}});
 });
 await page.goto("http://127.0.0.1:3192/");
 await page.waitForLoadState("networkidle");
 const click=name=>page.getByRole("button",{name,exact:true}).click();
 const form=page.locator("dialog[open] form");
 const fill=async()=>{
   await form.locator("[name=email]").fill("demo@example.test");
   await form.locator("[name=password]").fill("example-test-only");
 };
 await click("Sign in");
 await fill();
 await form.getByText("Sign in").click();
 await page.getByText(/Cannot reach the sign-in service/).waitFor({timeout:20000});
 offline=false;
 await click("Create account");
 await fill();
 await form.getByText("Create account").click();
 await page.getByText(/Check your inbox/).waitFor();
 await click("Forgot password?");
 await form.locator("[name=email]").fill("demo@example.test");
 await click("Send reset link");
 await page.getByText(/If registered/).waitFor();
 await click("Back to sign in");
 await fill();
 await form.getByText("Sign in").click();
 await page.getByRole("button",{name:"Profile",exact:true}).waitFor();
 await page.locator("#request").fill("I need an e-commerce website. Budget ₹25,000. private-test-marker.");
 await page.getByRole("checkbox").check();
 await click("Use rules only");
 await click("Client reply");
 await page.getByLabel("Fictional client reply").fill("75 products.");
 await click("Approve");
 await click("Keep approvals and add next reply");
 await click("Checklist");
 await page.getByRole("checkbox").first().check();
 await click("Save project");
 await click("Cancel");
 assert.equal(writes,0);
 await click("Save project");
 await page.getByLabel("Project name").fill("Fictional store");
 await click("Save to cloud");
 await page.getByText("Fictional store · Saved").waitFor();
 assert.equal(project.completed,1);
 assert.equal(project.snapshot.history.length,1);
 await page.reload();
 await click("My projects");
 await click("Open");
 await click("Client reply");
 await page.getByText(/Reply 1 · 1 approved/).waitFor();
 await click("Client review");
 await page.getByText("Create review link").waitFor();
 assert.equal(link,null);
 await click("Create review link");
 const address=await page.getByLabel("Review address").inputValue();
 assert.equal(address,"http://127.0.0.1:3192/review#"+token);
 await click("Close");
 const guest=await browser.newPage({viewport:{width:375,height:800}});
 guest.setDefaultTimeout(5000);
 let blockers=3;
 await guest.route("https://briefreadytest.supabase.co/**",route=>{
   const req=route.request();
   assert.ok(req.url().endsWith("/rpc/brief_review"));
   const {k,d,f}=req.postDataJSON();
   assert.equal(k,token);
   if(link.revoked)return route.fulfill({body:"null",contentType:"application/json"});
   if(d){link.decision=d;link.feedback=f;link.responded_at=new Date().toISOString();}
   return route.fulfill({json:{body:link.body,revision:1,blockers,answered:!!link.decision}});
 });
 await guest.goto(address);
 await guest.getByText(/Approval is unavailable/).waitFor();
 assert.equal(await guest.getByText("Approve brief").count(),0);
 await guest.locator("textarea").fill("5 pages");
 guest.once("dialog",d=>d.accept());
 await guest.getByText("Send clarification").click();
 await guest.getByText("Clarification sent.").waitFor();
 await click("Client review");
 await click("Review as client reply");
 assert.equal(await page.getByLabel("Fictional client reply").inputValue(),"5 pages");
 await page.getByRole("button",{name:"Approve",exact:true}).waitFor();
 await click("Client review");
 await click("Revoke link");
 await page.getByText(/Link revoked/).waitFor();
 await click("Close");
 await guest.reload();
 await guest.getByText(/invalid, expired/).waitFor();
 blockers=0;
 link={...link,decision:null,revoked:false};
 await guest.reload();
 await guest.getByRole("checkbox").check();
 guest.once("dialog",d=>d.accept());
 await guest.getByText("Approve brief").click();
 await guest.getByText("Approval recorded.").waitFor();
 assert.equal(link.decision,"approve");
 await guest.close();
 console.log("Simulated review preview, anonymous clarification, manual import, revocation and approval passed");
 await click("Checklist");
 assert.ok(await page.getByRole("checkbox").first().isChecked());
 await page.getByRole("checkbox").first().uncheck();
 await click("Save project");
 await click("Update project");
 await page.getByText("Fictional store · Saved").waitFor();
 assert.equal(project.revision,2);
 assert.equal(project.completed,0);
 stale=true;
 await click("Save project");
 await click("Update project");
 await page.getByText(/changed or was deleted/).waitFor();
 await click("Cancel");
 await page.reload();
 await click("My projects");
 await page.setViewportSize({width:375,height:810});
 await click("History");
 const history=page.getByRole("dialog",{name:"Version history"});
 await history.getByText("Changes · v1 → v2").waitFor();
 await history.getByText(/− .*e-commerce website/).waitFor();
 await history.getByText("Version 1 · Approved").waitFor();
 assert.ok(await history.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 page.once("dialog",d=>d.dismiss());
 await click("Restore version 1");
 assert.equal(project.revision,2);
 page.once("dialog",d=>d.accept());
 await click("Restore version 1");
 await history.getByText(/Restore could not be confirmed/).waitFor();
 assert.equal(project.revision,2);
 stale=false;
 page.once("dialog",d=>d.accept());
 await click("Restore version 1");
 await page.getByText(/Restored as version 3/).waitFor();
 assert.equal(project.revision,3);
 assert.equal(project.completed,1);
 assert.equal(versions.length,2);
 assert.equal(versions[0].completed,0);
 await click("History");
 await history.getByText("Changes · v2 → v3").waitFor();
 await history.getByLabel("View version").selectOption("1");
 await history.getByText("Changes · v1 → v3").waitFor();
 await history.getByText("No differences in the displayed content.").waitFor();
 assert.equal(await history.getByText("Approved · unverified reviewer").count(),1);
 await click("Back to projects");
 console.log("Simulated mobile revision comparison, cancel, stale protection, restore and approval retention passed");
 page.once("dialog",d=>d.accept());
 await click("Delete");
 await page.getByText(/No saved projects/).waitFor();
 assert.equal(project,null);
 await click("Close");
 console.log("Simulated consent, save, restore, task, reply, revision conflict and delete passed");
 await click("Profile");
 await page.getByText("demo@example.test").waitFor();
 await click("Sign out");
 await page.getByRole("button",{name:"Sign in",exact:true}).waitFor();
 for(const action of ["signup","recover","token","logout"]) assert.ok(calls.includes(action),action);
 console.log("Simulated account flows passed");
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
