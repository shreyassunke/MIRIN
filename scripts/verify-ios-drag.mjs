// Phone-sized check for the vertical exercise feed.
// A finger moving up advances. A vertical drag on the weight figure
// changes that number and stays on the exercise. An open history sheet
// keeps the feed where it is.
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright";

const OUT = ".screenshots";
mkdirSync(OUT, { recursive: true });

const BASE = process.env.BASE_URL ?? "http://localhost:5173";

const stubUser = {
  id: "00000000-0000-4000-8000-000000000000",
  aud: "authenticated",
  role: "authenticated",
  email: "lifter@example.com",
  user_metadata: { full_name: "Verification Run" },
  app_metadata: {},
  created_at: new Date().toISOString(),
};

async function seedSession(page) {
  await page.route("**/auth/v1/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/user")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(stubUser),
      });
      return;
    }
    if (url.includes("/token")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: "local-verification-token",
          token_type: "bearer",
          expires_in: 31536000,
          expires_at: Math.floor(Date.now() / 1000) + 31536000,
          refresh_token: "local-verification-refresh",
          user: stubUser,
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
  await page.goto(`${BASE}/auth`, { waitUntil: "domcontentloaded" });
  const signedIn = await page.evaluate(async (user) => {
    const mod = await import("/src/lib/supabase.ts");
    if (!mod.isSupabaseConfigured) return false;
    const client = mod.getSupabase();
    const key = client?.auth?.storageKey;
    if (!key) return false;
    localStorage.setItem(
      key,
      JSON.stringify({
        access_token: "local-verification-token",
        token_type: "bearer",
        expires_in: 31536000,
        expires_at: Math.floor(Date.now() / 1000) + 31536000,
        refresh_token: "local-verification-refresh",
        user,
      }),
    );
    return true;
  }, stubUser);
  if (!signedIn) {
    throw new Error("Could not seed a session — start the dev server with Supabase env vars.");
  }
}

async function regionLabel(page) {
  return page
    .getByRole("region", { name: /Swipe up or down/ })
    .getAttribute("aria-label");
}

async function swipe(page, x, y, dy) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 14 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    locale: "en-US",
    hasTouch: true,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error("PAGE", error.message));
  await seedSession(page);
  await page.goto(`${BASE}/today`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const req = indexedDB.open("mirin");
    const idb = await new Promise((res, rej) => {
      req.onsuccess = () => res(req.result);
      req.onerror = rej;
    });
    await new Promise((res, rej) => {
      const tx = idb.transaction("splits", "readwrite");
      const store = tx.objectStore("splits");
      const all = store.getAll();
      all.onsuccess = () => {
        const split = all.result.find((s) => s.isActive) ?? all.result[0];
        const d = new Date();
        const pad = (n) => String(n).padStart(2, "0");
        split.anchorDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        split.anchorIndex = split.dayTemplateIds.indexOf("push");
        store.put(split);
      };
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    idb.close();
  });
  await page.reload({ waitUntil: "networkidle" });
  const region = page.getByRole("region", { name: /Swipe up or down/ });
  await region.waitFor({ timeout: 15000 });

  const before = await regionLabel(page);
  if (!before || !/Exercise 1 of/.test(before)) {
    throw new Error(`Expected the first exercise, got "${before}"`);
  }
  const count = Number(before.match(/of (\d+)/)?.[1] ?? 0);
  if (count < 2) {
    throw new Error(`Need at least 2 exercises to page, got ${count}`);
  }

  const frame = page.locator("[data-exercise-frame]");
  const box = await frame.boundingBox();
  if (!box) throw new Error("Exercise frame has no box");
  await swipe(page, box.x + box.width / 2, box.y + box.height * 0.45, -260);

  const after = await regionLabel(page);
  if (!after || !/Exercise 2 of/.test(after)) {
    throw new Error(`Swipe up did not advance, still "${after}"`);
  }
  await page.screenshot({ path: `${OUT}/feed-advanced.png` });

  const weight = page.getByRole("textbox", { name: /^Weight \(/ }).first();
  await weight.waitFor();
  const weightBefore = await weight.inputValue();
  const weightBox = await weight.boundingBox();
  if (!weightBox) throw new Error("Weight figure has no box");
  await swipe(
    page,
    weightBox.x + weightBox.width / 2,
    weightBox.y + weightBox.height / 2,
    -160,
  );
  const weightAfter = await weight.inputValue();
  const stayed = await regionLabel(page);
  if (stayed !== after) {
    throw new Error(`Weight drag paged the feed: "${after}" -> "${stayed}"`);
  }
  if (weightAfter === weightBefore) {
    throw new Error(`Weight drag did not change ${weightBefore}`);
  }

  await page.getByRole("button", { name: /, history and form$/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await page.screenshot({ path: `${OUT}/history-sheet-half.png` });
  const more = page.getByRole("button", { name: "Show more" });
  if (await more.count()) {
    await more.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/history-sheet-full.png` });
  }
  const sheetBox = await dialog.boundingBox();
  if (!sheetBox) throw new Error("History sheet has no box");
  await swipe(
    page,
    sheetBox.x + sheetBox.width / 2,
    Math.min(sheetBox.y + 80, sheetBox.y + sheetBox.height / 2),
    -220,
  );
  const covered = await regionLabel(page);
  if (covered !== after) {
    throw new Error(`Open sheet let the feed page: "${covered}"`);
  }
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });

  console.log("PASS: vertical feed, figure reel, and history sheet");
  await browser.close();
}

main().catch((error) => {
  console.error("FAIL:", error);
  process.exit(1);
});
