import api from "../../services/api";

// POST /auth/login → data = { access_token, user: { id, username, branchId, role: { id, name, isSuperAdmin }, permissions } }
export async function login(form) {
  const response = await api.post("/auth/login", {
    username: form.username.trim(),
    password: form.password,
  });
  return response.data.data;
}
