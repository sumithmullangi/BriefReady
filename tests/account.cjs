const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try {
 const page=await browser.newPage();
 page.setDefaultTimeout(5000);
 const calls=[];
 let offline=true,project=null,stale=false;
 let writes=0;
 await page.route("https://briefreadytest.supabase.co/**",route=>{
   const req=route.request();
   const path=new URL(req.url()).pathname.split("/").at(-1);
   calls.push(path);
   if(offline) return route.abort();
   if(path==="briefready_projects"){
     const url=new URL(req.url());
     const method=req.method();
     assert.equal(method==="POST" || url.searchParams.get("owner_id")==="eq.test",true);
     if(method==="POST" || method==="PATCH"){
       writes++;
       if(stale) return route.fulfill({json:[]});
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
 await page.locator("#request").fill("I need an e-commerce website. Budget ₹25,000.");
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
