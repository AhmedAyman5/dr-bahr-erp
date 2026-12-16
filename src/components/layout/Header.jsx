// Top bar: the logged-in user (a round avatar with the initials + the username + the role name under it) + «المظهر»
// (حجم الخط + الألوان: AppearanceMenu) + change password (تغيير كلمة المرور) + logout (the only logout button in the
// app). Logout asks for confirmation first.
// The user updates right away (useSessionUser): GET /auth/me on load, or the user editing their own account.
// Look (prompt 102): no dark bar, a light wash of the surface color over the page gradient + a tinted bottom border;
// the two icon buttons are round and tinted; logout is an outlined pill (its confirm stays red).
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, LogOut } from "lucide-react";
import useSessionUser from "../../hooks/useSessionUser";
import { clearSession } from "../../services/session";
import ConfirmDialog from "../ui/ConfirmDialog";
import AppearanceMenu from "./AppearanceMenu";
import ChangePasswordModal from "./ChangePasswordModal";

// The round tinted icon buttons of the Header («المظهر», تغيير كلمة المرور).
const ROUND_BUTTON =
  "inline-flex size-10 items-center justify-center rounded-full border border-primary/15 bg-primary-soft text-primary transition-colors outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-primary/40";

// 1–2 letters from the username: the first letter of its first two parts ("mohamed.ali" → "MA", "admin" → "A").
function initialsOf(username) {
  const parts = (username ?? "").split(/[\s._-]+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function Header() {
  const navigate = useNavigate();
  const user = useSessionUser();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  // An old stored user has role = "SUPERADMIN" (a string): no role name until GET /auth/me replaces it.
  const roleName = user?.role?.name;

  function handleLogout() {
    clearSession();
    navigate("/login", { replace: true });
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-surface-border bg-header px-4 lg:px-6 print:hidden">
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-primary-hover text-sm font-bold text-white shadow-card"
        >
          {initialsOf(user?.username)}
        </span>
        <div className="me-2 flex flex-col leading-tight">
          <span className="text-sm font-semibold text-slate-900">{user?.username}</span>
          {roleName && <span className="text-xs text-slate-500">{roleName}</span>}
        </div>
        <AppearanceMenu buttonClassName={ROUND_BUTTON} />
        <button
          type="button"
          title="تغيير كلمة المرور"
          aria-label="تغيير كلمة المرور"
          onClick={() => setPasswordOpen(true)}
          className={ROUND_BUTTON}
        >
          <KeyRound size={20} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-primary px-4 py-1.5 text-sm font-medium text-primary transition-colors outline-none hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <LogOut size={18} />
        تسجيل الخروج
      </button>

      {/* Mounted only while open: every opening starts with an empty form. */}
      {passwordOpen && <ChangePasswordModal onClose={() => setPasswordOpen(false)} />}

      <ConfirmDialog
        open={confirmOpen}
        title="تسجيل الخروج"
        message="هل تريد تسجيل الخروج من البرنامج؟"
        confirmLabel="تسجيل الخروج"
        cancelLabel="إلغاء"
        onConfirm={handleLogout}
        onCancel={() => setConfirmOpen(false)}
      />
    </header>
  );
}

export default Header;
