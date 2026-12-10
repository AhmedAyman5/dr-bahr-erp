// Week 6 backup screen (/backups = النسخ الاحتياطي, backup.manage). All mocked (no backend, nothing is backed up):
// GET /system/status + GET /system/backups (../backend/doc/week6/system.txt sections 4 + 5) and the button's POST
// answers (201, copyOk false, 409, 500 BACKUP_FAILED). An ACCOUNTANT (no backup.manage) has no link and no page.
import { test, expect, FAKE_USER, API_URL, allowConsoleErrorOnce } from "./helpers";
import { NO_PAGE_PERMISSION, openAllSidebarGroups } from "./session-helpers";
import { ACCOUNTANT_USER, CORS, SYSTEM_STATUS_OK, openMocked } from "./permission-fixtures";

const STATUS = {
  ...SYSTEM_STATUS_OK,
  lastBackupSize: 3984588, // 3.8 MB
  lastError: "pg_dump failed: spawn /nope/bin/pg_dump ENOENT",
};
const BACKUPS = [
  { fileName: "drba7r-2026-12-08-0144.dump", size: 3984588, createdAt: "2026-12-07T23:44:02.691Z", inCopyDir: false },
  { fileName: "drba7r-2026-12-07-0143.dump", size: 161233, createdAt: "2026-12-06T23:43:39.068Z", inCopyDir: false },
];
const CREATED = { fileName: "drba7r-2026-12-08-1530.dump", size: 161258, copyOk: null };

// GET /system/status, GET /system/backups (call counters) and POST /system/backups → post = { status, body }.
async function mockBackups(page, post, status = STATUS) {
  const calls = { status: 0, list: 0, posts: [] };
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/system/status",
    (route) => {
      calls.status += 1;
      return route.fulfill({ status: 200, headers: CORS, json: { message: "ok", data: status } });
    },
  );
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/system/backups",
    (route) => {
      const request = route.request();
      if (request.method() === "POST") {
        calls.posts.push(request.postData());
        return route.fulfill({ status: post.status, headers: CORS, json: post.body });
      }
      calls.list += 1;
      return route.fulfill({ status: 200, headers: CORS, json: { message: "ok", data: BACKUPS } });
    },
  );
  return calls;
}

const created = (data) => ({ status: 201, body: { message: "Backup created successfully", data } });

async function openBackups(page, post, status) {
  let calls;
  await openMocked(page, "/backups", async () => {
    calls = await mockBackups(page, post, status);
  });
  await expect(page.getByRole("heading", { name: "النسخ الاحتياطي", exact: true })).toBeVisible();
  await expect(page.getByText("drba7r-2026-12-08-0144.dump").first()).toBeVisible();
  return calls;
}

// Click "نسخة احتياطية دلوقتي" → the POST (no body) and the reload of the state + the list after it.
async function backupNow(page, calls) {
  const before = { status: calls.status, list: calls.list };
  await page.getByRole("button", { name: "نسخة احتياطية دلوقتي" }).click();
  await expect.poll(() => calls.posts.length).toBe(1);
  expect(calls.posts[0] ?? "").toBe("");
  await expect.poll(() => calls.status).toBeGreaterThan(before.status);
  await expect.poll(() => calls.list).toBeGreaterThan(before.list);
}

test("the status card, the list and a good backup", async ({ page }) => {
  const calls = await openBackups(page, created(CREATED));
  const main = page.getByRole("main");
  await expect(main.getByText("البرنامج بياخد نسخة من بيانات البرنامج لوحده كل يوم")).toBeVisible();
  await expect(main.getByRole("alert")).toHaveCount(0); // backupWarning false

  const card = main.locator("section").filter({ hasText: "حالة النسخ الاحتياطي" });
  await expect(card.getByText("شغالة")).toHaveClass(/text-green-700/);
  await expect(card).toContainText("منذ");
  await expect(card.getByText("3.8 MB")).toBeVisible();
  await expect(card.getByText("مش متظبطة")).toBeVisible();
  await expect(card.getByText("ممكن تتظبط وقت التسطيب على OneDrive أو فلاشة")).toBeVisible();
  await expect(card.getByText("/backups", { exact: true })).toBeVisible();
  await expect(card.getByText("آخر خطأ:")).toBeVisible();
  await expect(card.getByText("pg_dump failed: spawn /nope/bin/pg_dump ENOENT")).toBeVisible();

  // The list: no second folder → "-"; sizes formatted.
  const rows = main.getByRole("row");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(2)).toContainText("157 KB");
  await expect(rows.nth(1).getByRole("cell").nth(3)).toHaveText("-");
  await expect(main.getByText("استرجاع نسخة مش من هنا")).toBeVisible();

  await backupNow(page, calls);
  await expect(main.getByText("اتعملت نسخة احتياطية: drba7r-2026-12-08-1530.dump")).toBeVisible();
  await expect(main.getByText("بس النسخة التانية فشلت")).toHaveCount(0);
});

test("the warning, a failed second copy and ✓ / ✗ per file", async ({ page }) => {
  const status = { ...STATUS, backupCopyOk: false, backupCopyDir: "/backups-copy", lastError: null, backupWarning: true };
  const calls = await openBackups(page, created({ ...CREATED, copyOk: false }), status);
  const main = page.getByRole("main");
  await expect(main.getByText("آخر نسخة احتياطية قديمة (أكتر من يومين) أو فشلت")).toBeVisible();
  await expect(main.getByText("فشلت", { exact: true })).toHaveClass(/text-red-700/);
  await expect(main.getByText("آخر خطأ:")).toHaveCount(0);
  await expect(main.getByText("✗ مش موجودة")).toHaveCount(2);

  await backupNow(page, calls);
  await expect(main.getByText("اتعملت نسخة احتياطية: drba7r-2026-12-08-1530.dump")).toBeVisible();
  await expect(main.getByText("بس النسخة التانية فشلت، راجع فولدر النسخة التانية")).toBeVisible();
});

test("409: another backup is running", async ({ page }) => {
  const body = { statusCode: 409, message: "A backup is already running", error: "Conflict", code: "INVALID_STATUS", field: null };
  const calls = await openBackups(page, { status: 409, body });
  allowConsoleErrorOnce(page, /status of 409/);
  await backupNow(page, calls);
  await expect(page.getByText("فيه نسخة احتياطية شغالة دلوقتي، استنى لما تخلص")).toBeVisible();
});

test("500 BACKUP_FAILED", async ({ page }) => {
  const body = { statusCode: 500, message: "Backup failed", error: "Internal Server Error", code: "BACKUP_FAILED", field: null };
  const calls = await openBackups(page, { status: 500, body });
  allowConsoleErrorOnce(page, /status of 500/);
  await backupNow(page, calls);
  await expect(page.getByText("النسخة الاحتياطية فشلت. بلّغ الدعم الفني")).toBeVisible();
});

test("an accountant (no backup.manage): no link, the page refused by URL", async ({ page }) => {
  await openAllSidebarGroups(page);
  await openMocked(page, "/backups", async () => {}, ACCOUNTANT_USER);
  await expect(page.getByText(NO_PAGE_PERMISSION)).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link", { name: "سجل العمليات" })).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link", { name: "النسخ الاحتياطي" })).toHaveCount(0);
  // The system administrator has it.
  await openMocked(page, "/", async () => {}, FAKE_USER);
  await expect(page.getByRole("navigation").getByRole("link", { name: "النسخ الاحتياطي" })).toHaveAttribute("href", "/backups");
});
