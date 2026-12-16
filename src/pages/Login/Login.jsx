import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogIn } from "lucide-react";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import useBrand from "../../hooks/useBrand";
import { APP_TAGLINE } from "../../services/brand";
import { saveSession, takeSessionExpired } from "../../services/session";
import { getErrorMessage } from "../../utils/errors";
import { login } from "./loginApi";

const EMPTY_FORM = { username: "", password: "" };

function Login() {
  const navigate = useNavigate();
  // No session yet: the last brand this browser saw (services/brand.js), else AXON.
  const brand = useBrand();
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Came here after a 401 (services/api.js)? Read once: a reload of /login no longer shows it.
  const [sessionExpired, setSessionExpired] = useState(takeSessionExpired);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  function validate() {
    const errors = {};
    if (!form.username.trim()) errors.username = "اسم المستخدم مطلوب";
    if (!form.password) errors.password = "كلمة المرور مطلوبة";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSessionExpired(false);
    if (!validate()) return;

    setLoading(true);
    try {
      const data = await login(form);
      saveSession(data.access_token, data.user);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, { context: "login" }));
      setLoading(false);
    }
  }

  return (
    // The theme's dark chrome gradient fills the screen (backdrop tokens; «فاتح كلاسيك»: the light gray of before).
    <div className="flex min-h-screen items-center justify-center bg-linear-to-br from-backdrop to-backdrop-end p-4">
      <div className="w-full max-w-sm rounded-card border border-surface-border bg-surface p-6 shadow-popover">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <img src={brand.logo} alt={brand.name} className="h-16 max-w-full object-contain" />
          <p className="max-w-full text-lg font-bold break-words text-slate-900" data-brand-name>
            {brand.name}
          </p>
          <p className="text-sm text-slate-500">{APP_TAGLINE}</p>
          <h1 className="mt-3 text-xl font-bold text-slate-900">تسجيل الدخول</h1>
        </div>

        {sessionExpired && (
          <Alert type="warning" className="mb-4">
            انتهت الجلسة، من فضلك سجّل الدخول مرة أخرى
          </Alert>
        )}
        {error && <Alert type="error" className="mb-4">{error}</Alert>}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="اسم المستخدم"
            name="username"
            value={form.username}
            onChange={handleChange}
            error={fieldErrors.username}
            autoComplete="username"
            autoFocus
            required
          />
          <Input
            label="كلمة المرور"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            error={fieldErrors.password}
            autoComplete="current-password"
            required
          />

          <Button type="submit" loading={loading} className="w-full">
            {!loading && <LogIn size={18} />}
            {loading ? "جارٍ تسجيل الدخول..." : "دخول"}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default Login;
