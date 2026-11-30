import { expect, test } from "@playwright/test";

test("landing page communicates the local-first promise", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Your music should hit the stage—not a submission error.",
    }),
  ).toBeVisible();
  await expect(page.getByText("Your audio never leaves this browser.")).toBeVisible();
});
