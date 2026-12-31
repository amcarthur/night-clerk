import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("./editor.html");
  await expect(page.locator(".stage canvas")).toBeVisible();
  await expect(page.locator(".notice")).toHaveCount(0);
});
test("transport, curve, drag track, cues and duplication", async ({ page }) => {
  const by = (s: string) => page.getByRole("button", { name: s, exact: true });
  await by("Duplicate").click();
  await expect(page.locator(".strip strong")).toContainText("copy");
  await by("Cast").click();
  await by("Point").click();
  await expect(page.locator(".chip")).toHaveCount(4);
  await page.getByLabel("Ease power", { exact: true }).fill("2");
  await expect(page.getByLabel("Ease power", { exact: true })).toHaveValue("2");
  const bar = await page.locator(".bar").first().boundingBox();
  await page.mouse.move(bar!.x + 15, bar!.y + 9);
  await page.mouse.down();
  await page.mouse.move(bar!.x + 65, bar!.y + 9, { steps: 4 });
  await page.mouse.up();
  expect(
    Number(await page.getByLabel("Start", { exact: true }).inputValue()),
  ).toBeGreaterThan(0);
  await page.getByText("+ Add cue").click();
  await page.getByLabel("Effect", { exact: true }).selectOption("phone");
  await page.getByTitle("Restart and clear taps").click();
  await page.getByTitle("Next frame").click();
  await expect(page.locator(".transport code")).toContainText("0.02");
  await page.getByLabel("Playback rate").selectOption("0.25");
  await page.getByTitle("Play", { exact: true }).click();
  await by("Tap gate").click();
  await expect(page.locator(".pulse")).toHaveCount(1);
  await page.getByTitle("Pause", { exact: true }).click();
  await page.getByTitle("Switch viewport").click();
  await expect(page.locator(".viewport")).toHaveClass(/vertical/);
});
test("validation, import, export and draft play", async ({ page }) => {
  await page.locator('input[accept=".json"]').setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("alert").click();
  await page.getByText("Theme", { exact: true }).click();
  await page.getByLabel("name", { exact: true }).fill("Moon Motel");
  await page.keyboard.press("Enter");
  await page.getByText("Save", { exact: true }).click();
  await expect(page.getByText("Saved locally")).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByText("Export", { exact: true }).click();
  const item = await dl;
  expect(item.suggestedFilename()).toEqual("Moon Motel.json");
  await page.locator('input[accept=".json"]').setInputFiles(await item.path());
  await expect(page.getByText("Theme imported")).toBeVisible();
  const popup = page.context().waitForEvent("page");
  await page.getByText("Play shift").click();
  const p = await popup;
  await expect(p.locator("#house")).toHaveText("Moon Motel");
  await expect(p.locator("#game")).toHaveAttribute("data-state", "ready");
});
test("import sprite and preview it", async ({ page }) => {
  await page.getByText("Assets", { exact: true }).click();
  await page.locator('input[accept*="glb"]').setInputFiles("public/bell.webp");
  await expect(page.locator(".tiles")).toContainText("bell");
  await page.getByText("Add to scene").click();
  await expect(page.locator(".bar")).toHaveCount(2);
  await expect(page.locator(".notice")).toHaveCount(0);
});
test("a rigged model with an embedded texture can be added without a rebuild", async ({
  page,
}) => {
  await page.getByText("Assets", { exact: true }).click();
  await page.locator('input[accept*="glb"]').setInputFiles({
    name: "winged.glb",
    mimeType: "model/gltf-binary",
    buffer: await (
      await import("node:fs/promises")
    ).readFile("public/emperor.glb"),
  });
  await expect(page.locator(".tiles")).toContainText("winged");
  await page.getByText("Add to scene").click();
  await expect(page.locator(".bar")).toHaveCount(2);
  await expect(page.locator(".notice")).toHaveCount(0);
});
test("direct a side entrance on a different landing", async ({ page }) => {
  await page.getByRole("button", { name: "Cast", exact: true }).click();
  await page.getByLabel("Entrance", { exact: true }).selectOption("left");
  await page.getByRole("button", { name: "Scene", exact: true }).click();
  await page
    .getByLabel("Preview landing")
    .selectOption({ label: "Grand Lobby" });
  await expect(page.getByLabel("Room name", { exact: true })).toHaveValue(
    "Grand Lobby",
  );
  await expect(page.locator(".notice")).toHaveCount(0);
});
