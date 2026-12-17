import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const base = new URL("/", process.env.FRONTEND_URL).href;
async function login(name, path) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  p.on("pageerror", (e) => console.error(e));
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 240));
  });
  await p.goto(base + path);
  await p.locator("[name=email]").fill(name + "@veyra.test");
  await p.locator("[name=password]").fill(process.env.DEMO_PASSWORD);
  await p.getByRole("button", { name: "Log in", exact: true }).click();
  return p;
}
try {
  const p = await login("rider3", "list");
  const name = "Swift " + Date.now().toString().slice(-6);
  const field = (x, v) => p.getByLabel(x, { exact: true }).fill(v);
  const click = (x) => p.getByRole("button", { name: x, exact: true }).click();
  await p.getByLabel("category").selectOption("Hatchback");
  for (const [x, v] of Object.entries({
    brand: "Suzuki",
    model: name,
    registration: "MH" + Date.now(),
    engine: "1197 cc",
    mileage: "18 km/l",
    features: "Bluetooth",
    description: "Compact city hatchback",
  }))
    await field(x, v);
  await click("Continue");
  for (const [x, v] of Object.entries({
    location: "City centre",
    hourly: "300",
    daily: "2100",
    weekly: "12000",
    deposit: "2500",
    rules: "Return with a full tank",
  }))
    await field(x, v);
  await click("Continue");
  const inputs = p.locator("input[type=file]");
  await inputs.first().setInputFiles(Array(3).fill("public/Suzuki_Swift.webp"));
  for (let i = 1; i < 4; i++)
    await inputs
      .nth(i)
      .setInputFiles({
        name: "fixture.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("fictional demo"),
      });
  await click("Continue");
  await click("Submit for review");
  await p
    .getByText("Suzuki " + name)
    .first()
    .waitFor();
  console.log("Host submission", name);
  const admin = await login("admin", "admin");
  await admin
    .locator("article")
    .filter({ hasText: name })
    .getByText("Approve")
    .click();
  await admin.getByText("Pending review · 0").waitFor();
  await p.reload();
  const card = p.locator("article").filter({ hasText: name }).first();
  await card.getByText(/Approved/).waitFor();
  console.log("Approved listing in host desk");
  p.once("dialog", (d) => d.accept());
  await card.getByText("Delete").click();
  await card.waitFor({ state: "detached" });
  console.log("Removed browser test listing");
} finally {
  await browser.close();
}
