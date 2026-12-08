// Week 5 branch scope on the REAL API (the mocked tests: branch-scope.spec.js): a بياع of a NEW test branch opens an
// existing sales invoice (necessarily of another branch) by URL → the not-found state. The tagged user and branch are
// deleted at the end.
import {
  test,
  expect,
  setSession,
  API_URL,
  API_DOWN_MESSAGE,
  allowConsoleErrorOnce,
  apiLogin,
  createByApi,
  deleteByTag,
  isApiUp,
  randomTag,
} from "./helpers";

test("real API: another branch's sales invoice opened by a scoped user = the not-found state", async ({
  page,
  request,
}) => {
  test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
  const tag = randomTag();
  const admin = await apiLogin(request);
  const headers = { Authorization: `Bearer ${admin.access_token}` };

  const listResponse = await request.get(`${API_URL}/sales-invoices`, { headers, params: { page: 1, pageSize: 1 } });
  const invoice = (await listResponse.json()).data.items[0];
  test.skip(!invoice, "No sales invoice exists in the database (run npm run seed:demo)");

  const branch = await createByApi(request, admin.access_token, "/branch", { name: `فرع نطاق ${tag}`, address: "عنوان" });
  const username = `scope.${tag}`.toLowerCase();
  const password = "Scope@123";
  const user = await createByApi(request, admin.access_token, "/users", {
    username,
    password,
    roleId: "role-sales",
    branchId: branch.id,
  });
  try {
    const session = await apiLogin(request, username, password);
    expect(session.user.branchId).toBe(branch.id);
    await setSession(page, session.access_token, session.user);
    // The 404 of GET /sales-invoices/:id (twice: the dev StrictMode loads twice on the first render).
    allowConsoleErrorOnce(page, /status of 404/);
    allowConsoleErrorOnce(page, /status of 404/);
    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByText("فاتورة البيع غير موجودة أو محذوفة")).toBeVisible();
    await expect(page.getByRole("link", { name: "العودة إلى فواتير البيع" })).toBeVisible();
  } finally {
    await request.delete(`${API_URL}/users/${user.id}`, { headers });
    await deleteByTag(request, admin.access_token, "/branch", tag);
  }
});
