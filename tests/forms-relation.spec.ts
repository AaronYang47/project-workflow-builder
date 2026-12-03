import { readFile } from "node:fs/promises";
import { expect, test } from "playwright/test";
import { createE2EWorkflow, WORKFLOW_STORAGE_KEY } from "./support/e2e-workflow";
import { authBypassEnabled } from "./support/auth-mode";

test.skip(!authBypassEnabled(), "Requires the local test authentication bypass.");

test("the integrated Studio maps, assigns and downloads its issued forms", async ({ page }) => {
  const file = createE2EWorkflow();
  await page.addInitScript(
    ({ key, file }) => {
      if (sessionStorage.getItem("forms-fixture-seeded")) return;
      sessionStorage.setItem("forms-fixture-seeded", "1");
      localStorage.setItem(
        key,
        JSON.stringify({ state: { file, workspaceOwnerId: "dev-bypass" }, version: 0 }),
      );
    },
    { key: WORKFLOW_STORAGE_KEY, file },
  );
  await page.goto("/release-conditions");
  await page.getByRole("link", { name: "Forms’ Relation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Contract relationships" })).toBeVisible();
  await expect(page.locator(".brand strong")).toHaveText("Falcon");

  await page.getByRole("button", { name: "Workflow map" }).click();
  await expect(page.getByRole("heading", { name: "All forms" })).toBeVisible();
  await expect(page.locator(".react-flow__node-form")).toHaveCount(38);
  await page.getByRole("button", { name: /Conflicts & review/ }).click();
  await expect(page.getByRole("heading", { name: "Conflicts & review" })).toBeVisible();
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Falcon-Relationships-overview-11x17.pdf");
  const pdf = await readFile((await download.path())!);
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await page.getByRole("button", { name: "Close PDF export" }).click();

  await page.getByRole("searchbox", { name: "Find a form" }).fill("NDA");
  await page.getByRole("button", { name: /^Open NDA / }).click();
  await page.getByRole("link", { name: "Project forms", exact: true }).click();
  await expect(page).toHaveURL(/\/release-conditions\/forms\/assignments/);
  const workspace = page.getByRole("main");
  await expect(workspace.getByRole("heading", { name: "Project forms" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(workspace.getByRole("combobox", { name: "Issued form" })).toHaveValue("NDA");
  await workspace
    .getByRole("combobox", { name: "Phase", exact: true })
    .selectOption("high-level-2");
  await workspace
    .getByRole("combobox", { name: "Department", exact: true })
    .selectOption("pre-construction");
  await workspace.getByRole("button", { name: "Assign form", exact: true }).click();
  await expect(workspace.getByRole("button", { name: "Assigned", exact: true })).toBeDisabled();

  await page.reload();
  await expect(workspace.getByRole("heading", { name: "Project forms" })).toBeVisible();
  const projectAssignments = workspace.getByRole("region", { name: "Project assignments" });
  await expect(projectAssignments).toContainText("Phase-01");
  await projectAssignments.getByRole("link", { name: /pre-construction/i }).click();
  await expect(page.getByRole("region", { name: "Assigned forms" })).toContainText("NDA");
  await page.getByRole("link", { name: "Open Steps Workspace" }).click();
  const chapter = page.locator('[data-release-condition-chapter-id="pre-construction"]');
  await expect(chapter.getByRole("region", { name: "Assigned forms" })).toContainText("NDA");
  await chapter.getByRole("link", { name: "NDA · Phase-01" }).click();
  await expect(workspace.getByRole("combobox", { name: "Phase", exact: true })).toHaveValue(
    "high-level-2",
  );
  await expect(workspace.getByRole("combobox", { name: "Department", exact: true })).toHaveValue(
    "pre-construction",
  );
  await workspace.getByRole("button", { name: /^Remove NDA assignment/ }).click();
  await expect(workspace.getByRole("button", { name: "Assign form", exact: true })).toBeEnabled();
});
