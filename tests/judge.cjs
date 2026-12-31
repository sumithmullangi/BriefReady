const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
  const browser=await chromium.launch({channel:"msedge"});
  try {
    for(const width of [320,768,1366]){
      const page=await browser.newPage({viewport:{width,height:780}});
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.setDefaultTimeout(6000);
      let calls=0;
      await page.route("**/api/analyse",async route=>{
        calls++;
        await new Promise(resolve=>setTimeout(resolve,150));
        await route.fulfill({json:{rejected:0,items:[null]}});
      });
      await page.goto("http://127.0.0.1:3120/");
      await page.waitForLoadState("networkidle");
      const input=page.locator("#request");
      const consent=page.getByRole("checkbox",{name:/fictional/});
      const analyse=page.getByRole("button",{name:"Analyse request"});
      await input.fill("   ");
      await consent.check();
      assert.ok(await analyse.isDisabled());
      const source="I need a website. Launch by 31 February 2027. "+ "X".repeat(6001);
      await input.fill(source);
      assert.equal((await input.inputValue()).length,6000);
      assert.ok(!await consent.isChecked());
      await consent.check();
      await analyse.evaluate(b=>{b.click();b.click()});
      await page.getByText(/No usable AI results/).waitFor();
      assert.equal(calls,1);
      assert.equal(await page.locator(".source p").innerText(),source.slice(0,6000));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.getByRole("button",{name:"Client reply",exact:true}).click();
      const reply=page.getByLabel("Fictional client reply");
      await reply.fill("0 pages. 31 February 2027. Maybe, 5 pages.");
      assert.equal(await page.locator(".approve").count(),0);
      await reply.fill("5 pages. Launch in 12 days.");
      assert.equal(await page.locator(".index button").count(),2);
      await page.locator(".approve").click();
      await page.locator(".approve").click();
      await page.getByRole("button",{name:"Brief",exact:true}).click();
      await page.getByText("Launch in 12 days",{exact:false}).first().waitFor();
      assert.deepEqual(errors,[]);
      console.log(width,"consent, maximum length, duplicate click, malformed response, date correction passed");
      await page.close();
    }
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
