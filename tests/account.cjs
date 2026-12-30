const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try {
 const page=await browser.newPage();
 page.setDefaultTimeout(5000);
 const calls=[];
 let offline=true;
 await page.route("https://briefreadytest.supabase.co/**",route=>{
   const req=route.request();
   const path=new URL(req.url()).pathname.split("/").at(-1);
   calls.push(path);
   if(offline) return route.abort();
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
 await click("Profile");
 await page.getByText("demo@example.test").waitFor();
 await click("Sign out");
 await page.getByRole("button",{name:"Sign in",exact:true}).waitFor();
 for(const action of ["signup","recover","token","logout"]) assert.ok(calls.includes(action),action);
 console.log("Simulated account flows passed");
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
