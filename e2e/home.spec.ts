import { expect, test } from "@playwright/test";

test("workspace exposes the core competition-music workflow", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Every cue, under control." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Add routine" })).toBeVisible();
  await expect(page.getByText("Demo workspace. Rules and results are illustrative")).toBeVisible();
});
