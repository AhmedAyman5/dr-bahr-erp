// All backend calls of the chart of accounts page. Docs: ../backend/doc/week4/accounts.txt.
import api from "../../services/api";

// The tree: the 5 roots with nested "children" (any depth), by code; every account has "balance".
export async function getAccountsTree() {
  const response = await api.get("/accounts");
  return response.data.data;
}

// A flat array of every account, by code (the "الحساب الرئيسي" dropdown).
export async function getAccountsFlat() {
  const response = await api.get("/accounts", { params: { flat: true } });
  return response.data.data;
}

// The branches: a branch's cashAccountId (null = acc-1101) marks an account as a branch cash box.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// Only the documented fields: the server makes code / type / isGroup / systemKey.
export async function createAccount(form) {
  const body = { name: form.name.trim(), parentId: form.parentId, isCash: form.isCash };
  const response = await api.post("/accounts", body);
  return response.data.data;
}

// changes = ONLY the changed fields among { name, isCash } (never null: both are required columns).
export async function updateAccount(id, changes) {
  const response = await api.patch(`/accounts/${id}`, changes);
  return response.data.data;
}

export async function deleteAccount(id) {
  await api.delete(`/accounts/${id}`);
}
