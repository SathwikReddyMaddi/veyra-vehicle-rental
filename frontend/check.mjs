import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(120000);
  p.on("pageerror", (e) => console.error(e));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 300));
  });
  await p.goto(new URL("/", process.env.FRONTEND_URL).href);
  await p.locator(".card").first().waitFor();
  for (const width of [360, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 980 });
    console.log(
      width,
      await p.evaluate(() => document.documentElement.scrollWidth),
    );
    await p.screenshot({ path: "../screen" + width + ".png" });
  }
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.getByText("Log in", { exact: true }).first().click();
  await p.locator("[name=email]").fill("rider1@veyra.test");
  await p.locator("[name=password]").fill(process.env.DEMO_PASSWORD);
  await click("Log in");
  await p.locator(".card a").first().click();
  await click("Continue to checkout");
  await p.getByText("I accept the", { exact: false }).locator("input").check();
  await click("Pay in Demo Mode");
  await p.getByText("Download invoice").waitFor();
  console.log("Booked", p.url());
  const download = p.waitForEvent("download");
  await click("Download invoice");
  console.log((await download).suggestedFilename());
  await p.locator("summary").first().click();
  await click("Cancel booking");
  await click("Confirm cancellation");
  await p.getByText(/Booking #.*Cancelled/).waitFor();
  console.log("Cancelled");
} finally {
  await browser.close();
}

