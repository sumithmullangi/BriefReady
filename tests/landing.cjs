// Run against the locally built app on port 3120. No live AI or account is required.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { join } = require("node:path");

async function check(browser, width, reduce) {
  const page = await browser.newPage({
    viewport: { width, height: width < 700 ? 820 : 870 },
    reducedMotion: reduce ? "reduce" : "no-preference",
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  const unexpected = [];
  page.on("pageerror", err => errors.push(err.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:3120" || url.pathname.startsWith("/api/")) {
      unexpected.push(url.hostname + url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("http://127.0.0.1:3120/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  const view = page.getByRole("region", { name: "Interactive example" });
  const steps = view.getByRole("group", { name: "Example steps" });
  const step = name => steps.getByRole("button", {name, exact: true}).click();
  const request = page.getByLabel("Original request");
  const consent = page.getByLabel("This request is fictional.");
  const review = page.getByRole("button", { name: "Use rules only" });
  const noOverflow = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };

  await noOverflow();
  assert.equal(await steps.getByRole("button").count(), 5);
  assert.ok(await review.isDisabled());
  if (reduce) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  else {
    const name = await page.locator(".studio-sketch .brief-spark").first()
      .evaluate(el => getComputedStyle(el).animationName);
    assert.equal(name, "brief-spark");
  }
  assert.equal(await page.evaluate(() => {
    const picture = document.querySelector(".studio-sketch").getBoundingClientRect();
    const title = document.querySelector(".intro em").getBoundingClientRect();
    return picture.left > title.right && picture.bottom <= document.querySelector(".lede").getBoundingClientRect().top;
  }), true, "Illustration and headline must not overlap");
  if (process.env.BRIEF_PREVIEW) {
    await page.screenshot({ path:join(process.env.BRIEF_PREVIEW, "sketch-" + width + ".png"),
      fullPage:true, animations:"disabled" });
  }
  await page.getByRole("button", { name:"Try an example" }).click();
  const original = await request.inputValue();
  await consent.check();
  for (const [name, quote] of [["Confirmed","budget is ₹25,000"],["Unclear","modern"],["Excluded","No blog"]]) {
    await view.getByRole("button", {name: new RegExp("^"+name)}).click();
    assert.equal(await view.locator("mark[data-active=true]").textContent(), quote);
    assert.ok(original.includes(quote));
  }
  await view.getByRole("button", {name:/Next · Questions/}).click();
  assert.match(await view.innerText(), /in 15 days.*launch tomorrow/);
  await step("Client reply");
  assert.match(await view.innerText(), /5 open blockers/);
  await view.getByText("Approve example").click();
  assert.match(await view.innerText(), /0 open blockers/);
  await noOverflow();
  await step("Brief");
  assert.match(await view.innerText(), /Ready to quote with stated exclusions/);
  await step("Checklist");
  await view.getByRole("checkbox").first().check();
  await step("Client reply");
  await view.getByText("Undo approvals").click();
  assert.match(await view.innerText(), /5 open blockers/);
  await view.getByText("Approve example").click();
  assert.equal(await request.inputValue(), original);
  assert.ok(await consent.isChecked());
  await review.click();
  assert.match(await page.getByLabel("Readiness").innerText(), /5 open blockers/);
  assert.equal(await page.locator("aside p").textContent(), original);
  await page.getByRole("navigation").getByText("Checklist").click();
  assert.equal(await page.locator('input[type="checkbox"]:checked').count(), 0);
  await noOverflow();
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(width + "px passed, reduced motion " + reduce);
}

(async () => {
  const browser = await chromium.launch({channel:"msedge",headless:true});
  try {
    for (const width of [1440, 390, 320, 768, 960]) await check(browser, width, width < 900);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
