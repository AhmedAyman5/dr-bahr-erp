// The core auth calls of a logged-in user (the login itself is pages/Login/loginApi.js).
// Docs: ../backend/doc/week1/auth.txt, ../backend/doc/week5/roles.txt (change password).
import api from "./api";

// GET /auth/me → the same user object as the login: { id, username, branchId, role, permissions }.
export async function getMe() {
  const response = await api.get("/auth/me");
  return response.data.data;
}

// PATCH /auth/password → data null; the token stays valid. The confirmation field is never sent.
export async function changePassword({ currentPassword, newPassword }) {
  const response = await api.patch("/auth/password", { currentPassword, newPassword });
  return response.data.data;
}
