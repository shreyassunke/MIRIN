// Verifies the mobile UI: wheel picker behavior, logo placement, lazy routes.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:5174";
const OUT = ".screenshots";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const page = await context.newPage();
const errors = [];
const failures = [];
const isAuthNoise = (text) =>
  /supabase|Failed to fetch|net::ERR|401|AuthApiError|Invalid Refresh Token/i.test(text);
page.on("pageerror", (err) => {
  if (!isAuthNoise(err.message)) errors.push(err.message);
});
page.on("console", (msg) => {
  if (msg.type() === "error" && !isAuthNoise(msg.text())) errors.push(msg.text());
});
const expect = async (name, cond) => {
  if (!(await cond())) failures.push(name);
};

const stubUser = {
  id: "00000000-0000-4000-8000-000000000000",
  aud: "authenticated",
  role: "authenticated",
  email: "lifter@example.com",
  user_metadata: { full_name: "Verification Run" },
  app_metadata: {},
  created_at: new Date().toISOString(),
};
await page.route("**/auth/v1/**", async (route) => {
  const url = route.request().url();
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: url.includes("/user")
      ? JSON.stringify(stubUser)
      : url.includes("/token")
        ? JSON.stringify({
            access_token: "local-verification-token",
            token_type: "bearer",
            expires_in: 31536000,
            expires_at: Math.floor(Date.now() / 1000) + 31536000,
            refresh_token: "local-verification-refresh",
            user: stubUser,
          })
        : "{}",
  });
});
await page.goto(`${BASE}/auth`, { waitUntil: "domcontentloaded" });
await page.evaluate(async (user) => {
  const mod = await import("/src/lib/supabase.ts");
  const client = mod.getSupabase();
  const key = client?.auth?.storageKey;
  if (!key) return;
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
}, stubUser);

await page.goto(`${BASE}/today`, { waitUntil: "networkidle" });
await page.waitForTimeout(700);

// The assertions below need Push day (Lateral Raise + dumbbell wheel), so
// re-anchor the active split's rotation to land Push on today regardless of
// the real calendar date.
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
await page.waitForTimeout(700);

// Mobile has no top bar by design; the floating pill nav is the chrome.
await expect("mobile nav pill visible", () =>
  page.getByRole("link", { name: "Today" }).isVisible(),
);

const feed = page.getByRole("region", { name: /Swipe up or down/ });
await expect("vertical feed is labelled", () => feed.isVisible());
const before = await feed.getAttribute("aria-label");
const frame = await page.locator("[data-exercise-frame]").boundingBox();
const phoneFrame = await page.locator(".today-phone-frame").boundingBox();
await expect("exercise frame fills the phone column", () => {
  if (!frame || !phoneFrame) return false;
  return frame.height > phoneFrame.height * 0.55;
});
await expect("active page still has the 3D stage", () =>
  page.locator("[data-exercise-frame] .weight-stage").first().isVisible(),
);
const name = page.getByRole("button", { name: /, history and form$/ }).first();
const figures = page.getByRole("textbox", { name: /^Weight \(/ }).first();
const nameAtRest = await name.boundingBox();
const weightAtRest = await figures.boundingBox();
await page.screenshot({ path: `${OUT}/full-card.png` });
if (frame && before && /of [2-9]/.test(before)) {
  const startY = frame.y + Math.min(frame.height * 0.42, (nameAtRest?.y ?? frame.y) + 80);
  await page.mouse.move(frame.x + frame.width / 2, startY);
  await page.mouse.down();
  await page.mouse.move(frame.x + frame.width / 2, startY - 180, { steps: 10 });
  const nameMid = await name.boundingBox();
  const weightMid = await figures.boundingBox();
  await expect("swipe moves the name and the figures together", () => {
    if (!nameAtRest || !weightAtRest || !nameMid || !weightMid) return false;
    const nameDy = nameAtRest.y - nameMid.y;
    const weightDy = weightAtRest.y - weightMid.y;
    return nameDy > 40 && weightDy > 40 && Math.abs(nameDy - weightDy) < 28;
  });
  await page.mouse.move(frame.x + frame.width / 2, startY - 280, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
}
await expect("swipe up advances the exercise", async () => {
  const label = await feed.getAttribute("aria-label");
  return Boolean(label && /Exercise 2 of/.test(label));
});
await page.screenshot({ path: `${OUT}/feed-advanced.png` });
await page.screenshot({ path: `${OUT}/full-card-advanced.png` });

const weight = page.getByRole("textbox", { name: /^Weight \(/ }).first();
const parked = await feed.getAttribute("aria-label");
const weightBefore = await weight.inputValue();
const weightBox = await weight.boundingBox();
if (weightBox) {
  await page.mouse.move(weightBox.x + weightBox.width / 2, weightBox.y + weightBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    weightBox.x + weightBox.width / 2,
    weightBox.y + weightBox.height / 2 - 160,
    { steps: 12 },
  );
  await page.mouse.up();
  await page.waitForTimeout(300);
}
await expect("weight drag stays on the exercise", async () => {
  const label = await feed.getAttribute("aria-label");
  return label === parked;
});
await expect("weight drag changes the figure", async () =>
  (await weight.inputValue()) !== weightBefore,
);

await page.getByRole("button", { name: /, history and form$/ }).click();
await page.waitForTimeout(300);
await expect("history sheet opens", () => page.getByRole("dialog").isVisible());
await page.screenshot({ path: `${OUT}/history-sheet.png` });
const held = await feed.getAttribute("aria-label");
const dialogBox = await page.getByRole("dialog").boundingBox();
if (dialogBox) {
  await page.mouse.move(dialogBox.x + 40, dialogBox.y + dialogBox.height - 40);
  await page.mouse.down();
  await page.mouse.move(dialogBox.x + 40, dialogBox.y + dialogBox.height - 260, {
    steps: 12,
  });
  await page.mouse.up();
  await page.waitForTimeout(300);
}
await expect("open sheet blocks paging", async () =>
  (await feed.getAttribute("aria-label")) === held,
);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

await expect("progress dots are gone", async () =>
  (await page.locator(".exercise-rail").count()) === 0,
);
await page.evaluate(() => window.scrollTo(0, 0));
const place = await feed.getAttribute("aria-label");
const counted = place?.match(/Exercise (\d+) of (\d+)/);
let remaining =
  counted == null ? 1 : Number(counted[2]) - Number(counted[1]) + 1;
for (let step = 0; step < remaining && step < 12; step += 1) {
  const box = await page.locator("[data-exercise-frame]").boundingBox();
  if (!box) break;
  const y = box.y + Math.min(box.height * 0.35, 220);
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, y - box.height * 0.55, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(700);
}
await expect("end of the scroll shows the MIRIN mark", async () => {
  const label = await feed.getAttribute("aria-label");
  return (
    Boolean(label && /End of the workout/.test(label)) &&
    (await page.locator(".exercise-end-mark").isVisible())
  );
});
await page.screenshot({ path: `${OUT}/workout-end.png` });

// Lazy routes still render.
await page.goto(`${BASE}/profile/progress`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await expect("progress renders under profile", () =>
  page.getByRole("heading", { name: "Profile", exact: true }).isVisible(),
);
await expect("account opens from the profile gear", () =>
  page.getByRole("link", { name: "Account", exact: true }).isVisible(),
);
await page.goto(`${BASE}/log`, { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await expect("log renders (lazy)", () =>
  page.getByRole("heading", { name: "Log" }).isVisible(),
);
await page.goto(`${BASE}/split`, { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await expect("split renders (lazy)", () =>
  page.getByRole("heading", { name: "Split" }).isVisible(),
);
await page.goto(`${BASE}/history`, { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await expect("history renders", () =>
  page.getByRole("heading", { name: "History", exact: true }).isVisible(),
);
await expect("progress no longer lives on history", async () =>
  (await page.getByRole("link", { name: "Progress", exact: true }).count()) ===
  0,
);
await page.goto(`${BASE}/log/body`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await expect("log body tab renders (lazy)", () =>
  page.getByRole("heading", { name: "Measurements" }).isVisible(),
);
await expect("log tabs render", () =>
  page.getByRole("link", { name: "Body", exact: true }).isVisible(),
);
await expect("core fields seeded", () =>
  page.getByRole("button", { name: /^Waist/ }).isVisible(),
);
await expect("derived section renders", () =>
  page.getByRole("heading", { name: "Derived" }).isVisible(),
);
// Body weight is a daily number; a second stepper here would be the old
// duplicate coming back.
await expect(
  "body weight is not duplicated on the body tab",
  async () =>
    (await page.getByRole("button", { name: /^Body weight/ }).count()) === 0,
);

await browser.close();

if (errors.length || failures.length) {
  if (errors.length) console.error("PAGE ERRORS:\n" + errors.join("\n"));
  if (failures.length)
    console.error("ASSERTION FAILURES:\n" + failures.join("\n"));
  process.exit(1);
}
console.log("OK: all mobile assertions passed");
