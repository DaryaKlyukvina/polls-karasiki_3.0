import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Header } from "../components/Layout";

function useBack() {
  const loc = useLocation();
  return (loc.state as { back?: string } | null)?.back ?? "/";
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const back = useBack();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email.trim(), password);
      navigate(back, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось войти.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="page">
      <Header />
      <form className="card" onSubmit={submit} style={{ gap: 14 }}>
        <h1 className="title-xl">Вход</h1>
        <label className="field">
          <span>Почта</span>
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input className="input" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <label className="check small">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Показать пароль
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="btn btn--primary" disabled={busy}>Войти</button>
        <p className="muted small">
          Нет аккаунта? <Link to="/register" state={{ back }}>Зарегистрироваться</Link>
        </p>
      </form>
    </main>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const back = useBack();
  const [form, setForm] = useState({ email: "", nickname: "", password: "", password_confirm: "" });
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.password_confirm) {
      setErrors({ password_confirm: "Пароли не совпадают." });
      return;
    }
    setBusy(true);
    setErrors({});
    setError("");
    try {
      await register({ ...form, email: form.email.trim(), nickname: form.nickname.trim() });
      navigate(back, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields);
        if (!Object.keys(err.fields).length) setError(err.message);
      } else setError("Не удалось зарегистрироваться.");
    } finally {
      setBusy(false);
    }
  };
  const f = (k: keyof typeof form, label: string, type: string, auto: string) => (
    <label className="field">
      <span>{label}</span>
      <input className="input" type={type} autoComplete={auto} value={form[k]} onChange={set(k)} required aria-invalid={!!errors[k]} maxLength={k === "nickname" ? 32 : undefined} />
      {errors[k] && <span className="error">{errors[k]}</span>}
    </label>
  );
  return (
    <main className="page">
      <Header />
      <form className="card" onSubmit={submit} style={{ gap: 14 }}>
        <h1 className="title-xl">Регистрация</h1>
        {f("email", "Почта", "email", "email")}
        {f("nickname", "Никнейм", "text", "username")}
        {f("password", "Пароль", "password", "new-password")}
        {f("password_confirm", "Повторите пароль", "password", "new-password")}
        <label className="check small">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
          Принимаю условия использования и политику конфиденциальности
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="btn btn--primary" disabled={busy || !agree}>Зарегистрироваться</button>
        <p className="muted small">
          Уже есть аккаунт? <Link to="/login" state={{ back }}>Войти</Link>
        </p>
      </form>
    </main>
  );
}
