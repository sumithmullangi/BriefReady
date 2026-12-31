// Run with Playwright and Edge against the local app. No network services needed.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { join } = require("node:path");
const origin = process.env.BRIEF_URL || "http://127.0.0.1:3120";

async function run(browser, width) {
  const page = await browser.newPage({viewport:{width,height:810}, reducedMotion:"reduce"});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === origin && !url.pathname.startsWith("/api/") ? route.continue() : route.abort();
  });
  await page.goto(origin, {timeout:30000});
  await page.waitForLoadState("networkidle");
  const button = name => page.getByRole("button",{name,exact:true});
  const open = () => button("Accent color").click();
  const hex = page.getByLabel("Hex color");
  const color = () => page.evaluate(()=>document.documentElement.dataset.accent);
  assert.equal(await color(),"#E35352");
  await page.reload({waitUntil:"networkidle"});
  assert.equal(await color(),"#E35352");
  const input = page.getByLabel("Original request");
  await button("Try an example").click();
  const original = await input.inputValue();
  const sketchColor = () => page.locator(".studio-sketch .brief-wipe").last().evaluate(el=>getComputedStyle(el).stroke);
  const initialShade = await sketchColor();
  await open();
  await button("Grove").click();
  assert.equal(await color(),"#08634F");
  assert.notEqual(await sketchColor(),initialShade);
  assert.equal(await sketchColor(),await page.locator(".intro em").evaluate(el=>getComputedStyle(el).color));
  const bounds = await page.locator("#accent-menu").boundingBox();
  assert(bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= 810);
  if(process.env.BRIEF_PREVIEW) await page.screenshot({path:join(process.env.BRIEF_PREVIEW,"accent-"+width+".png")});
  await hex.fill("#bad!");
  assert.equal(await color(),"#08634F");
  await hex.fill("ffffff");
  assert.equal(await color(),"#FFFFFF");
  assert.notEqual(await page.locator(".intro em").evaluate(el=>getComputedStyle(el).color),"rgb(255, 255, 255)");
  await hex.fill("#7124ac");
  await page.keyboard.press("Escape");
  assert.equal(await input.inputValue(),original);
  await page.reload();
  await page.waitForFunction(()=>document.documentElement.dataset.accent==="#7124AC");
  await button("Try an example").click();
  await page.getByLabel("This request is fictional.").check();
  await button("Use rules only").click();
  await page.getByLabel("Readiness").waitFor();
  await open();
  assert.equal(await hex.inputValue(),"#7124AC");
  const stateColor = () => page.locator(".source mark").first().evaluate(el=>getComputedStyle(el).backgroundColor);
  const originalStatus = await stateColor();
  await button("Grove").click();
  assert.equal(await page.locator(".filter[aria-pressed=true]").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(8, 99, 79)");
  assert.equal(await stateColor(), originalStatus);
  assert.equal(await page.locator("aside p").textContent(),original);
  await page.keyboard.press("Escape");
  if(process.env.BRIEF_PREVIEW) await page.screenshot({path:join(process.env.BRIEF_PREVIEW,"combined-real-"+width+".png")});
  await open();
  await button("Reset").click();
  assert.equal(await hex.inputValue(),"#E35352");
  assert.equal(await color(),"#E35352");
  assert.equal(await page.evaluate(()=>localStorage.getItem("briefready.accent")),null);
  // The open menu covers the page heading on phones. Tap outside its edge.
  await page.mouse.click(4, 4);
  assert.equal(await hex.isVisible(),false);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("Accent passed at",width);
}

(async()=>{
  const browser = await chromium.launch({channel:"msedge",headless:true});
  try {
    for(const width of [1360,390,320,768]) await run(browser,width);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
