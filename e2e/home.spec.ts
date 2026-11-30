import { expect, test } from "@playwright/test";

test("workspace exposes the core competition-music workflow", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Every cue, under control." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Add routine" })).toBeVisible();
  await expect(page.getByText("Demo workspace. Rules and results are illustrative")).toBeVisible();
});


test("valid v2 workspace persists without hydration errors", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydration|did not match|server rendered/i.test(message.text())) {
      browserErrors.push(`console: ${message.text()}`);
    }
  });

  const savedWorkspace = {
    schemaVersion: 2,
    studioName: "Saved Studio",
    season: "2027–28",
    competitions: [
      {
        id: "saved-event",
        name: "Saved Invitational",
        city: "Oakland, CA",
        startsOn: "2028-02-10",
        endsOn: "2028-02-12",
        musicDueOn: "2028-01-25",
        rules: {
          acceptedFormats: ["mp3"],
          maxFileSizeMb: 10,
          maxDurationSeconds: {},
          namingPattern: "any",
          cleanLyricsRequired: false,
          reviewedAt: "2027-11-01",
          sourceLabel: "Saved sample rules",
          isSample: true,
        },
      },
    ],
    routines: [],
    resolutions: [],
  };

  await page.addInitScript(
    ({ key, workspace }) => window.localStorage.setItem(key, JSON.stringify(workspace)),
    { key: "cuepilot-demo-v2", workspace: savedWorkspace },
  );

  await page.goto("/");
  await expect(page.getByText("Saved Studio", { exact: true })).toBeVisible();
  await expect(page.getByText("2027–28 season", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Saved Studio", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Every cue, under control." })).toBeVisible();
  expect(browserErrors).toEqual([]);
});
