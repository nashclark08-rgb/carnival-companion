// Phone layout check: visits every screen on several iPhone and Android
// profiles and fails on sideways scrolling, content hidden under the bottom
// tab bar, or tap targets smaller than 40px. Run after e2e/stage1.mjs (it
// reuses that data). Run: node e2e/mobile.mjs [screenshot-dir]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const { chromium, devices } = createRequire(import.meta.url)("playwright");
const APP = process.env.APP_URL ?? "http://127.0.0.1:3000";
const MAIL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const SHOTS = process.argv[2] ?? "e2e/screenshots/mobile";
mkdirSync(SHOTS, { recursive: true });

const PHONES = ["iPhone SE", "iPhone 15 Pro Max", "Pixel 7", "Galaxy S9+"];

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
  throw new Error(`No code for ${to}`);
}

/** Layout problems on the current page, measured in the browser. */
async function audit(page) {
  return page.evaluate(async () => {
    const problems = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 1) {
      problems.push(`page scrolls sideways (${document.documentElement.scrollWidth}px > ${vw}px)`);
    }
    for (const el of document.querySelectorAll("a, button, select, input:not([type=hidden]), summary")) {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (!r.width || !r.height || style.visibility === "hidden") continue;
      if (el.closest("p") && el.tagName === "A") continue; // links inside a sentence
      if (el.type === "file") continue;
      if (r.height < 40 && !(el.type === "color")) {
        problems.push(`small tap target (${Math.round(r.height)}px): ${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || el.name || "").trim().slice(0, 30)}"`);
      }
      if (r.right > vw + 1) problems.push(`off-screen to the right: ${el.tagName.toLowerCase()} "${(el.textContent || "").trim().slice(0, 30)}"`);
    }
    // Is the end of the page reachable above the bottom tab bar?
    const nav = document.querySelector("nav.fixed");
    const main = document.querySelector("main");
    if (nav && main) {
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise((r) => setTimeout(r, 50));
      const last = [...main.children].at(-1)?.getBoundingClientRect();
      if (last && last.bottom > nav.getBoundingClientRect().top + 1) problems.push("last content hidden under the tab bar");
      window.scrollTo(0, 0);
    }
    return problems;
  });
}

const browser = await chromium.launch();
let failures = 0;
try {
  for (const name of PHONES) {
    const ctx = await browser.newContext({ ...devices[name] });
    const page = await ctx.newPage();
    const slug = name.replace(/\W+/g, "-").toLowerCase();
    const check = async (label, shot = true) => {
      await page.waitForLoadState("networkidle");
      const problems = await audit(page);
      if (shot) await page.screenshot({ path: `${SHOTS}/${slug}--${label}.png`, fullPage: false });
      for (const p of problems) console.log(`FAIL ${name} / ${label}: ${p}`);
      failures += problems.length;
      if (!problems.length) console.log(`ok - ${name} / ${label}`);
    };

    await page.goto(`${APP}/login`);
    await check("login");
    const sentAt = Date.now() - 1000;
    await page.fill("#email", "nat@example.com");
    await page.click("text=Email me a sign-in code");
    await page.waitForSelector("#code");
    await check("login-code");
    await page.fill("#code", await latestCode("nat@example.com", sentAt));
    await page.click("button:has-text('Sign in')");
    await page.waitForURL(/\/admin/);

    for (const path of ["/admin", "/admin/families", "/admin/athletes", "/admin/more", "/admin/team", "/admin/seasons", "/admin/club", "/settings"]) {
      await page.goto(APP + path);
      await check(path.replace(/\//g, "_").slice(1) || "root");
    }
    // Open an athlete row and the add form, where the longest forms are.
    await page.goto(`${APP}/admin/athletes`);
    await page.locator("details summary").nth(1).click();
    await check("admin_athletes-open");

    // Parent and athlete screens, through view-as.
    await page.goto(`${APP}/admin`);
    const famOpt = await page.locator("optgroup[label^='Families'] option").first().getAttribute("value");
    await page.selectOption("select[name=target]", famOpt);
    await page.click("button:has-text('View')");
    await page.waitForURL(/\/home/);
    await check("parent-home");
    await page.goto(`${APP}/family`);
    await check("parent-family");
    await page.click("button:has-text('Exit')");
    await page.waitForURL(/\/admin$/);
    const athOpt = await page.locator("optgroup[label^='Athletes'] option").first().getAttribute("value");
    await page.selectOption("select[name=target]", athOpt);
    await page.click("button:has-text('View')");
    await page.waitForURL(/\/home/);
    await check("athlete-home");
    await page.click("button:has-text('Exit')");
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(failures ? `${failures} phone layout problem(s)` : "phone layout check passed");
process.exit(failures ? 1 : 0);
