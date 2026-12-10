// Top bar: logged-in username + the role name under it + font size menu (حجم الخط) + change password
// (تغيير كلمة المرور) + logout (the only logout button in the app). Logout asks for confirmation first.
// The user updates right away (useSessionUser): GET /auth/me on load, or the user editing their own account.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, LogOut, UserCircle } from "lucide-react";
import useSessionUser from "../../hooks/useSessionUser";
import { clearSession } from "../../services/session";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import ChangePasswordModal from "./ChangePasswordModal";
import FontSizeMenu from "./FontSizeMenu";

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
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6 print:hidden">
      <div className="flex items-center gap-2 text-slate-700">
        <UserCircle size={24} className="text-slate-400" />
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-medium">{user?.username}</span>
          {roleName && <span className="text-xs text-slate-500">{roleName}</span>}
        </div>
        <FontSizeMenu />
        <Button
          variant="ghost"
          size="icon"
          title="تغيير كلمة المرور"
          aria-label="تغيير كلمة المرور"
          onClick={() => setPasswordOpen(true)}
        >
          <KeyRound size={20} />
        </Button>
      </div>

      <Button variant="danger-ghost" onClick={() => setConfirmOpen(true)}>
        <LogOut size={18} />
        تسجيل الخروج
      </Button>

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
