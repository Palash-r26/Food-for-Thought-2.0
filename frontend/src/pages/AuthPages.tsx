import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import { FiX } from "react-icons/fi";
import { apiClient } from "../api/client";
import type { AppDispatch } from "../app/store";
import { setSession, type User } from "../features/auth/authSlice";

type SessionResponse = { token: string; user: User };

function useSaveSession() {
  const dispatch = useDispatch<AppDispatch>();
  return (session: SessionResponse) => dispatch(setSession(session));
}

function AuthPanel({
  children,
  mode,
  onClose,
}: {
  children: ReactNode;
  mode: "login" | "signup";
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("input, button, a")?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45">
      <button
        aria-label={`Close ${mode === "login" ? "sign in" : "sign up"}`}
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
      <section
        aria-labelledby="auth-panel-title"
        aria-modal="true"
        className="relative flex h-full w-full max-w-[560px] flex-col overflow-y-auto bg-white px-6 py-5 shadow-2xl sm:px-8"
        ref={panelRef}
        role="dialog"
      >
        <button
          aria-label="Close"
          className="flex h-11 w-11 items-center justify-center self-start rounded-full text-slate-700 transition hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-600"
          onClick={onClose}
          type="button"
        >
          <FiX aria-hidden="true" className="text-2xl" />
        </button>
        <div className="mt-4 flex items-start justify-between gap-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950" id="auth-panel-title">
              {mode === "login" ? "Login" : "Sign up"}
            </h1>
            <p className="mt-2 text-sm font-medium text-slate-700">
              {mode === "login" ? (
                <>New to Food for Thought? <Link className="font-bold text-orange-700 hover:underline" to="/signup">Create an account</Link></>
              ) : (
                <>Already have an account? <Link className="font-bold text-orange-700 hover:underline" to="/login">Login</Link></>
              )}
            </p>
            <div aria-hidden="true" className="mt-6 h-0.5 w-10 bg-slate-950" />
          </div>
          <div className="mt-1 flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-orange-50 ring-8 ring-slate-50 sm:h-28 sm:w-28">
            <img alt="" aria-hidden="true" className="h-16 w-16 rounded-2xl sm:h-[4.5rem] sm:w-[4.5rem]" src="/food-for-thought.svg" />
          </div>
        </div>
        <div className="mt-8">{children}</div>
      </section>
    </div>
  );
}

function LegalNote({ creatingAccount = false }: { creatingAccount?: boolean }) {
  return (
    <p className="mt-3 text-xs font-medium leading-5 text-slate-700">
      {creatingAccount
        ? "By creating an account, you agree to use Food for Thought responsibly."
        : "Sign in to continue to your Food for Thought account."}
    </p>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const saveSession = useSaveSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const close = useCallback(() => navigate("/"), [navigate]);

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
    <AuthPanel mode="login" onClose={close}>
      <form className="space-y-0" onSubmit={submit}>
        <label className="sr-only" htmlFor="login-email">Email</label>
        <input
          autoComplete="email"
          className="min-h-[72px] w-full border border-slate-300 px-5 text-base outline-none placeholder:text-slate-500 focus:border-orange-600 focus:ring-1 focus:ring-orange-600"
          id="login-email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email"
          required
          type="email"
          value={email}
        />
        <label className="sr-only" htmlFor="login-password">Password</label>
        <input
          autoComplete="current-password"
          className="-mt-px min-h-[72px] w-full border border-slate-300 px-5 text-base outline-none placeholder:text-slate-500 focus:z-10 focus:border-orange-600 focus:ring-1 focus:ring-orange-600"
          id="login-password"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password"
          required
          type="password"
          value={password}
        />
        <button
          className="mt-6 min-h-16 w-full bg-orange-600 px-5 text-base font-extrabold text-white shadow-sm transition hover:bg-orange-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={loading}
          type="submit"
        >
          {loading ? "SIGNING IN…" : "LOGIN"}
        </button>
        <LegalNote />
      </form>
    </AuthPanel>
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
  const close = useCallback(() => navigate("/"), [navigate]);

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
    <AuthPanel mode="signup" onClose={close}>
      <form className="space-y-0" onSubmit={submit}>
        <label className="sr-only" htmlFor="signup-phone">Phone number</label>
        <input
          autoComplete="tel"
          className="min-h-[72px] w-full border border-slate-300 px-5 text-base outline-none placeholder:text-slate-500 focus:z-10 focus:border-orange-600 focus:ring-1 focus:ring-orange-600"
          id="signup-phone"
          maxLength={20}
          minLength={7}
          onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
          placeholder="Phone number"
          required
          type="tel"
          value={form.phone}
        />
        <label className="sr-only" htmlFor="signup-name">Name</label>
        <input
          autoComplete="name"
          className="-mt-px min-h-[72px] w-full border border-slate-300 px-5 text-base outline-none placeholder:text-slate-500 focus:z-10 focus:border-orange-600 focus:ring-1 focus:ring-orange-600"
          id="signup-name"
          maxLength={100}
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          placeholder="Name"
          required
          value={form.name}
        />
        <label className="sr-only" htmlFor="signup-email">Email</label>
        <input
          autoComplete="email"
          className="-mt-px min-h-[72px] w-full border border-slate-300 px-5 text-base outline-none placeholder:text-slate-500 focus:z-10 focus:border-orange-600 focus:ring-1 focus:ring-orange-600"
          id="signup-email"
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          placeholder="Email"
          required
          type="email"
          value={form.email}
        />
        <label className="sr-only" htmlFor="signup-password">Password, at least 8 characters</label>
        <input
          autoComplete="new-password"
          className="-mt-px min-h-[72px] w-full border border-slate-300 px-5 text-base outline-none placeholder:text-slate-500 focus:z-10 focus:border-orange-600 focus:ring-1 focus:ring-orange-600"
          id="signup-password"
          minLength={8}
          onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          placeholder="Password (at least 8 characters)"
          required
          type="password"
          value={form.password}
        />
        <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="signup-role">Account type</label>
        <select
          className="mt-2 min-h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm outline-none focus:border-orange-600 focus:ring-1 focus:ring-orange-600"
          id="signup-role"
          onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
          value={form.role}
        >
          <option value="CUSTOMER">Student / customer</option>
          <option value="PARTNER">Mess / tiffin partner</option>
        </select>
        <button
          className="mt-6 min-h-16 w-full bg-orange-600 px-5 text-base font-extrabold text-white shadow-sm transition hover:bg-orange-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={loading}
          type="submit"
        >
          {loading ? "CREATING ACCOUNT…" : "CONTINUE"}
        </button>
        <LegalNote creatingAccount />
      </form>
    </AuthPanel>
  );
}
