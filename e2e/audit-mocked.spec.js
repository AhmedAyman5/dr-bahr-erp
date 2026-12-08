// Audit log (/audit-logs), mocked (no backend): "بواسطة <username>" filters the list by that user (Mazen's Week 5
// answer 1). Without users.manage the المستخدم Select is hidden, so a removable chip "المستخدم: <username>" shows the
// filter. A failed login of an unknown username (userId null) has no button.
import { test, expect, API_URL } from "./helpers";
import { ACCOUNTANT_USER, CORS, mockGet, openMocked } from "./permission-fixtures";
import { BRANCH } from "./fake-records";

const LINES = [
  {
    id: "a1",
    action: "CREATE",
    entityType: "Customer",
    entityId: "c1",
    entityCode: "CUS-000001",
    userId: "u1",
    username: "admin",
    branchId: "b1",
    ipAddress: "172.18.0.1",
    changes: null,
    createdAt: "2026-12-07T10:00:00.000Z",
  },
  {
    id: "a2",
    action: "LOGIN_FAILED",
    entityType: "User",
    entityId: null,
    entityCode: null,
    userId: null,
    username: "nobody",
    branchId: null,
    ipAddress: "172.18.0.1",
    changes: null,
    createdAt: "2026-12-07T09:00:00.000Z",
  },
];

test("بواسطة admin → the next GET /audit-logs has userId; the chip shows it and ✕ removes it", async ({ page }) => {
  const queries = [];
  await openMocked(page, "/audit-logs", async () => {
    await mockGet(page, "/branch", [BRANCH]);
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/audit-logs",
      (route) => {
        const params = Object.fromEntries(new URL(route.request().url()).searchParams);
        queries.push(params);
        const items = params.userId ? [LINES[0]] : LINES;
        const meta = { page: 1, pageSize: Number(params.pageSize), total: items.length, totalPages: 1 };
        return route.fulfill({ headers: CORS, json: { message: "ok", data: { items, meta } } });
      },
    );
  }, ACCOUNTANT_USER);

  const byAdmin = page.getByRole("button", { name: "عرض عمليات admin بس" });
  await expect(byAdmin).toBeVisible();
  // The failed login of an unknown username: plain text, no button.
  await expect(page.getByText("اسم مستخدم غير موجود: nobody")).toBeVisible();
  await expect(page.getByRole("button", { name: /عرض عمليات nobody/ })).toHaveCount(0);
  // No users.manage → no المستخدم Select, no chip yet.
  await expect(page.getByLabel("المستخدم")).toHaveCount(0);
  await expect(page.getByText("المستخدم: admin")).toHaveCount(0);
  expect(queries.at(-1).userId).toBeUndefined();

  await byAdmin.click();
  await expect.poll(() => queries.at(-1).userId).toBe("u1");
  expect(queries.at(-1).page).toBe("1");
  await expect(page.getByText("المستخدم: admin")).toBeVisible();
  await expect(page.getByText("اسم مستخدم غير موجود: nobody")).toHaveCount(0);

  const count = queries.length;
  await page.getByRole("button", { name: "إزالة فلتر المستخدم" }).click();
  await expect.poll(() => queries.length).toBe(count + 1);
  expect(queries.at(-1).userId).toBeUndefined();
  await expect(page.getByText("المستخدم: admin")).toHaveCount(0);

  // "مسح الفلاتر" clears it too.
  await byAdmin.click();
  await expect(page.getByText("المستخدم: admin")).toBeVisible();
  await page.getByRole("button", { name: "مسح الفلاتر" }).first().click();
  await expect(page.getByText("المستخدم: admin")).toHaveCount(0);
  await expect.poll(() => queries.at(-1).userId).toBeUndefined();
});
