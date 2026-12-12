// End-to-end walk-through of stage 1 against a local Supabase stack.
// Prereqs: `npx supabase start` (with seed.sql), the app running on :3000
// with .env.local pointing at the local stack.
// Run: node e2e/stage1.mjs [screenshot-dir]
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

// require() so a globally installed Playwright is found too.
const { chromium } = createRequire(import.meta.url)("playwright");

const APP = process.env.APP_URL ?? "http://127.0.0.1:3000";
const MAIL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const SHOTS = process.argv[2] ?? "e2e/screenshots";
mkdirSync(SHOTS, { recursive: true });

const run = Date.now().toString(36);
const email = (who) => `${who}+${run}@example.com`;
const NAT = "nat@example.com"; // seeded owner invite

async function latestCode(to, after) {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages = [] } = await res.json();
    const fresh = messages.find((m) => new Date(m.Created).getTime() >= after);
    if (fresh) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${fresh.ID}`)).json();
      const code = (msg.Text || msg.HTML).match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No sign-in code arrived for ${to}`);
}

async function signIn(browser, to, { mobile = true } = {}) {
  const ctx = await browser.newContext(
    mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1100, height: 900 } },
  );
  const page = await ctx.newPage();
  await page.goto(`${APP}/`);
  await page.waitForURL(/\/login/);
  const sentAt = Date.now() - 1000;
  await page.fill("#email", to);
  await page.click("text=Email me a sign-in code");
  await page.waitForSelector("#code");
  await page.fill("#code", await latestCode(to, sentAt));
  await page.click("button:has-text('Sign in')");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const ok = (msg) => console.log(`ok - ${msg}`);

const browser = await chromium.launch();
try {
  // 1. Nat (seeded owner) signs in and lands in the admin portal.
  const nat = await signIn(browser, NAT, { mobile: false });
  await nat.waitForURL(/\/admin$/);
  ok("owner lands on admin dashboard");

  // Season (needed before families can be approved).
  await nat.goto(`${APP}/admin/seasons`);
  if (!(await nat.locator("text=Current").count())) {
    const y = new Date().getFullYear();
    await nat.fill("#name", `${y}/${String(y + 1).slice(2)}`);
    await nat.fill("#starts_on", `${y}-01-01`);
    await nat.fill("#ends_on", `${y + 1}-06-30`);
    await nat.click("button:has-text('Add season')");
    await nat.waitForSelector("text=Current");
  }
  ok("season is open");

  // Admin enters an athlete with athletics details before the family signs up.
  const miaLast = `Clark${run}`;
  await nat.goto(`${APP}/admin/athletes`);
  await nat.click("summary:has-text('Add an athlete')");
  const add = nat.locator("details[open] form").first();
  await add.locator("[name=first_name]").fill("Mia");
  await add.locator("[name=last_name]").fill(miaLast);
  await add.locator("[name=birth_year]").fill(String(new Date().getFullYear() - 12));
  await add.locator("[name=gender]").selectOption("F");
  await add.locator("[name=usual_events]").fill("100m, Long jump");
  await add.locator("[name=age_group]").fill("U13");
  await add.locator("[name=registration_number]").fill("NSW-12345");
  await add.locator("button:has-text('Add athlete')").click();
  await nat.waitForSelector(`text=Mia ${miaLast}`);
  ok("admin added athlete with athletics details");

  // Co-admin invite.
  await nat.goto(`${APP}/admin/team`);
  await nat.fill("#email", email("cody"));
  await nat.click("button:has-text('Invite')");
  await nat.waitForSelector(`text=${email("cody")}`);
  await nat.waitForSelector("text=Owner");
  ok("co-admin invited; owner listed");

  // 2. Pat signs up a family.
  const pat = await signIn(browser, email("pat"));
  await pat.waitForURL(/\/welcome/);
  await pat.fill("#family_name", `${miaLast} family`);
  const kids = pat.locator("form .rounded-xl.border");
  await kids.nth(0).locator("input").nth(0).fill("Tom");
  await kids.nth(0).locator("input").nth(1).fill(miaLast);
  await kids.nth(0).locator("input").nth(2).fill(String(new Date().getFullYear() - 10));
  await kids.nth(0).locator("select").selectOption("M");
  await shot(pat, "01-parent-family-setup");
  await pat.click("button:has-text('Send to club for approval')");
  await pat.waitForURL(/\/pending/);
  await shot(pat, "02-parent-pending");
  ok("parent family created and waiting for approval");

  // 3. Nat approves and links Mia to the family.
  await nat.goto(`${APP}/admin`);
  await nat.waitForSelector(`text=${miaLast} family`);
  assert.ok(await nat.locator(`text=${email("pat")}`).count(), "admin sees parent email on pending family");
  await shot(nat, "03-admin-dashboard");
  await nat.locator(".card", { hasText: `${miaLast} family` }).locator("button:has-text('Approve')").first().click();
  await nat.waitForSelector(`text=${miaLast} family`, { state: "detached" }).catch(() => {});
  await nat.goto(`${APP}/admin/athletes`);
  const miaRow = nat.locator("details", { hasText: `Mia ${miaLast}` });
  await miaRow.locator("summary").click();
  await miaRow.locator("select[name=family_id]").selectOption({ label: `${miaLast} family` });
  await miaRow.locator("button:has-text('Save')").click();
  await miaRow.locator("text=Saved").waitFor();
  await shot(nat, "04-admin-athletes");
  ok("admin approved family and linked admin-entered athlete");

  // 4. Pat sees both children, then gives Mia her own login.
  await pat.goto(`${APP}/`);
  await pat.waitForURL(/\/home/);
  assert.equal(await pat.locator("h3").count(), 2, "parent sees two children");
  assert.ok(await pat.locator("text=NSW-12345").count(), "parent sees registration number");
  await shot(pat, "05-parent-home");
  await pat.goto(`${APP}/family`);
  const miaCard = pat.locator(".card", { hasText: `Mia ${miaLast}` });
  await miaCard.locator("input[name=email]").fill(email("mia"));
  await miaCard.locator("button:has-text('Invite')").click();
  await miaCard.locator("text=waiting for first sign-in").waitFor();
  assert.ok(await pat.locator(".card", { hasText: `Tom ${miaLast}` }).locator("text=available from age 12").count());
  assert.ok(await pat.locator(`text=${email("pat")} (you)`).count(), "parent listed under parents and carers");
  await shot(pat, "06-parent-family-page");
  ok("parent invited athlete login; under-age child blocked");

  // 5. Mia signs in and sees only her athlete view.
  const mia = await signIn(browser, email("mia"));
  await mia.waitForURL(/\/home/);
  assert.equal(await mia.locator("h3").count(), 1, "athlete sees only herself");
  assert.equal(await mia.locator("nav >> text=Family").count(), 0, "athlete has no Family tab");
  await shot(mia, "07-athlete-home");
  await mia.goto(`${APP}/family`);
  await mia.waitForURL(/\/home/);
  ok("athlete login sees only her own record");

  // 6. Masquerade: Nat views as the family, then as Mia.
  await nat.goto(`${APP}/admin`);
  await nat.selectOption("select[name=target]", { label: `${miaLast} family` });
  await nat.click("button:has-text('View')");
  await nat.waitForURL(/\/home/);
  await nat.waitForSelector("text=Read-only");
  await shot(nat, "08-admin-view-as-family");
  await nat.goto(`${APP}/family`);
  assert.equal(await nat.locator("button:has-text('Invite')").count(), 0, "no invite forms while viewing as");
  assert.equal(await nat.locator("text=Edit details").count(), 0, "no edit forms while viewing as");
  await nat.goto(`${APP}/admin`);
  await nat.waitForURL(/\/home/); // admin pages bounce back while masquerading
  await nat.click("button:has-text('Exit')");
  await nat.waitForURL(/\/admin$/);
  await nat.selectOption("select[name=target]", { label: `Mia ${miaLast}` });
  await nat.click("button:has-text('View')");
  await nat.waitForSelector("text=athlete view");
  await shot(nat, "09-admin-view-as-athlete");
  await nat.click("button:has-text('Exit')");
  await nat.waitForURL(/\/admin$/);
  ok("view-as family and athlete, read-only, exit works");

  // 7. Club page renders.
  await nat.goto(`${APP}/admin/club`);
  await nat.waitForSelector("text=Upload logo");
  await nat.setInputFiles("input[name=logo]", "public/icons/icon-512.png");
  await nat.click("button:has-text('Upload logo')");
  await nat.waitForSelector("text=Logo updated");
  const logoSrc = await nat.locator("header img").getAttribute("src");
  assert.match(logoSrc, /storage\/v1\/object\/public\/club-assets\//, "header uses uploaded logo");
  await shot(nat, "10-admin-club");
  await nat.click("text=Go back to the default logo");
  await nat.waitForSelector("header img[src='/club-logo.png']");
  ok("club logo upload and reset");

  console.log("stage 1 e2e passed");
} finally {
  await browser.close();
}
