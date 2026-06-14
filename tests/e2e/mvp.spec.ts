import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test.describe("Honeydo PRD v0.4 MVP acceptance", () => {
  test("keeps the MVP information architecture focused", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/todos$/);

    const nav = page.locator("aside");
    for (const label of ["Todos", "Agent", "Council", "Docs", "Settings"]) {
      await expect(nav.getByRole("link", { name: new RegExp(label) })).toBeVisible();
    }
    for (const forbidden of ["Dashboard", "Candidates", "Reviews", "Harness", "Packages", "Ideas"]) {
      await expect(nav.getByText(forbidden, { exact: true })).toHaveCount(0);
    }

    for (const route of ["/dashboard", "/candidates", "/reviews", "/packages", "/harness", "/ideas"]) {
      await page.goto(route);
      await expect(page.getByText("Page not found or under construction")).toBeVisible();
    }
  });

  test("supports manual Todo creation, search, type view, and completion", async ({ page }) => {
    const title = `E2E Manual Todo ${Date.now()}`;

    await page.goto("/todos");
    await page.getByLabel("New todo title").fill(title);
    await page.getByLabel("New todo description").fill("Created from the MVP E2E acceptance flow.");
    await page.getByLabel("New todo priority").selectOption("P2");
    await page.getByLabel("New todo type").fill("评审");
    await page.getByRole("button", { name: /Add$/ }).click();

    await expect(page.getByText(title)).toBeVisible();
    await page.getByPlaceholder("Filter todos...").fill(title);
    await expect(page.getByText(title)).toBeVisible();

    await page.getByRole("button", { name: /Type/ }).click();
    await expect(page.getByRole("heading", { name: /评审/ })).toBeVisible();

    await page.getByRole("checkbox", { name: `Mark ${title} as done` }).click();
    await expect(page.getByText(title)).toBeHidden();
  });

  test("supports Docs editing and Todo linking", async ({ page }) => {
    const title = `E2E Linked Doc ${Date.now()}`;

    await page.goto("/docs");
    const emptyCreate = page.getByRole("button", { name: "Create manual note" });
    if (await emptyCreate.isVisible().catch(() => false)) {
      await emptyCreate.click();
    } else {
      await page.getByRole("button", { name: "New document" }).click();
    }

    await page.getByLabel("Document title").fill(title);
    await page.getByLabel("Document markdown").fill(`# ${title}\n\n## Notes\n\n- Supports the seed Todo context.`);
    await page.getByRole("button", { name: /Save/ }).click();
    await expect(page.getByText("Unsaved changes")).toBeHidden();

    await page.getByRole("button", { name: "Link to Todo" }).click();
    await page.getByPlaceholder("Search Todos by title, description, or type").fill("Honeydo v0.2");
    await page.getByRole("button", { name: /完成 Honeydo v0\.2 框架搭建/ }).click();
    await expect(page.getByText("1 linked")).toBeVisible();

    await page.goto("/todos");
    await page.getByPlaceholder("Filter todos...").fill("完成 Honeydo v0.2");
    await expect(page.getByText("1 Docs")).toBeVisible();
  });

  test("supports Council single-skill chat and Decision Note save", async ({ page }) => {
    await page.goto("/council");
    await expect(page.getByText(/AI 决策辅助|AI decision/i)).toBeVisible();

    await page.getByLabel("Message Council Skill").fill("Honeydo MVP 是否应该先补 E2E？");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText(/不会直接修改 Todo|不直接修改 Todo/)).toBeVisible();

    await page.getByRole("button", { name: /Summarize to Doc/ }).click();
    await expect(page.getByText("Review before saving to Docs")).toBeVisible();
    await page.getByRole("button", { name: "Save to Docs" }).click();
    await expect(page.getByText(/Decision Note saved to Docs/)).toBeVisible();

    await page.goto("/docs");
    await expect(page.getByText(/Decision Note - Honeydo MVP/)).toBeVisible();
  });

  test("keeps Agent writes confirmation-gated, deduped, and second-confirmed", async ({ page, request }) => {
    const createTitle = `E2E Agent Todo ${Date.now()}`;
    const deleteTitle = `E2E Delete Target ${Date.now()}`;

    await request.post("/api/v1/todos/", {
      data: { title: deleteTitle, priority: "P3", type: "整理" },
    });

    await page.goto("/agent");
    await page.getByLabel("Message Honeydo Agent").fill(`帮我新增一个待办：${createTitle}`);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Candidate Todos")).toBeVisible();
    await expect(page.getByText("准备执行")).toBeVisible();

    const beforeConfirm = await request.get(`/api/v1/todos/?search=${encodeURIComponent(createTitle)}`);
    expect((await beforeConfirm.json() as { total: number }).total).toBe(0);

    await page.getByRole("button", { name: /确认执行这 1 项更改/ }).click();
    await expect(page.getByText(/已执行计划|执行结果/)).toBeVisible();

    await page.goto("/todos");
    await page.getByPlaceholder("Filter todos...").fill(createTitle);
    await expect(page.getByRole("heading", { name: new RegExp(createTitle) })).toBeVisible();

    await page.goto("/agent");
    await page.getByLabel("Message Honeydo Agent").fill("完成 Honeydo v0.2 框架搭建");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Duplicate Check")).toBeVisible();
    await expect(page.getByRole("button", { name: "合并到已有事项" })).toBeDisabled();

    await page.getByLabel("Message Honeydo Agent").fill("请总结这段 Agent 对话并生成 Markdown 文档");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Review before saving to Docs")).toBeVisible();
    await page.getByRole("button", { name: "Cancel draft" }).click();

    await page.getByLabel("Message Honeydo Agent").fill(`删除${deleteTitle}`);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("该计划包含删除、归档、合并或覆盖类高风险操作，需要二次确认。第一次点击只会打开二次确认，不会写入数据。"))
      .toBeVisible();
    await page.getByRole("button", { name: "进入二次确认" }).click();

    const beforeSecondConfirm = await request.get(`/api/v1/todos/?search=${encodeURIComponent(deleteTitle)}`);
    expect((await beforeSecondConfirm.json() as { total: number }).total).toBe(1);

    await page.getByRole("button", { name: /确认执行这 1 项更改/ }).click();
    await expect(page.getByText(/已执行计划|执行结果/)).toBeVisible();

    await page.goto("/todos");
    await page.getByPlaceholder("Filter todos...").fill(deleteTitle);
    await expect(page.getByText(deleteTitle)).toHaveCount(0);
  });
});
