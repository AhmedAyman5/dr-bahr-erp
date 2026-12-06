// All backend calls of فحص السلامة. Docs: ../backend/doc/week4/statements.txt section 5. Read only.
import api from "../../services/api";

// GET /accounts/integrity → { ok, checks: [{ name, ok, details }] } (5 checks, in the server's order).
export async function getIntegrity() {
  const response = await api.get("/accounts/integrity");
  return response.data.data;
}
