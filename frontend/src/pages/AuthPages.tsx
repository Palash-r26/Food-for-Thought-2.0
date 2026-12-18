import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { setSession, type User } from "../features/auth/authSlice";
import type { AppDispatch } from "../app/store";
import { Button, Card } from "../components/ui";

type SessionResponse = { token: string; user: User };

function useSaveSession() {
  const dispatch = useDispatch<AppDispatch>();
  return (session: SessionResponse) => {
    window.localStorage.setItem("accessToken", session.token);
    dispatch(setSession(session));
  };
}

export function LoginPage() {
  const navigate = useNavigate();
  const saveSession = useSaveSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const session = await apiClient<SessionResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      saveSession(session);
      toast.success(`Welcome back, ${session.user.name}.`);
      navigate("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <Card>
        <h1 className="text-2xl font-bold">Sign in</h1>
        <p className="mt-1 text-sm text-slate-600">
          Sign in to browse meals and plan with your group.
        </p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium">
            Email
            <input
              autoComplete="email"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input
              autoComplete="current-password"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          <Button className="w-full" disabled={loading} type="submit">
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </form>
        <p className="mt-4 text-sm text-slate-600">
          New here? <Link className="font-semibold text-brand" to="/signup">Create an account</Link>
        </p>
      </Card>
    </div>
  );
}

export function SignupPage() {
  const navigate = useNavigate();
  const saveSession = useSaveSession();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "CUSTOMER",
  });
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const session = await apiClient<SessionResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      saveSession(session);
      toast.success(`Account created. Welcome, ${session.user.name}.`);
      navigate("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Signup failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <Card>
        <h1 className="text-2xl font-bold">Create your account</h1>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          {([
            ["name", "Name", "text"],
            ["email", "Email", "email"],
            ["phone", "Phone", "tel"],
            ["password", "Password (at least 8 characters)", "password"],
          ] as const).map(([field, label, type]) => (
            <label className="block text-sm font-medium" key={field}>
              {label}
              <input
                autoComplete={field === "password" ? "new-password" : field}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"
                minLength={field === "password" ? 8 : undefined}
                onChange={(event) =>
                  setForm((current) => ({ ...current, [field]: event.target.value }))
                }
                required
                type={type}
                value={form[field]}
              />
            </label>
          ))}
          <label className="block text-sm font-medium">
            Account type
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"
              onChange={(event) =>
                setForm((current) => ({ ...current, role: event.target.value }))
              }
              value={form.role}
            >
              <option value="CUSTOMER">Student / customer</option>
              <option value="PARTNER">Mess / tiffin partner</option>
            </select>
          </label>
          <Button className="w-full" disabled={loading} type="submit">
            {loading ? "Creating account..." : "Create account"}
          </Button>
        </form>
        <p className="mt-4 text-sm text-slate-600">
          Already registered? <Link className="font-semibold text-brand" to="/login">Sign in</Link>
        </p>
      </Card>
    </div>
  );
}
