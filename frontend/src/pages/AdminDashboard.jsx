import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FaLock, FaSignOutAlt } from "react-icons/fa";
import Hero from "../components/Hero";
import Resume from "../components/Resume";
import Certifications from "../components/Certifications";
import Communities from "../components/Communities";
import Contact from "../components/Contact";
import MessagesInbox from "../components/MessagesInbox";
import ProjectsAdmin from "../components/ProjectsAdmin";
import SkillsAdmin from "../components/SkillsAdmin";
import EducationAdmin from "../components/EducationAdmin";
import { buildAdminHeaders, clearAdminToken, getStoredAdminToken, storeAdminToken } from "../utils/adminAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

const initialLoginState = { username: "", password: "" };

function AdminDashboard() {
  const [loginForm, setLoginForm] = useState(initialLoginState);
  const [adminToken, setAdminToken] = useState(() => getStoredAdminToken());
  const [adminUser, setAdminUser] = useState(null);
  const [loadingSession, setLoadingSession] = useState(Boolean(getStoredAdminToken()));
  const [loggingIn, setLoggingIn] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });

  const validateSession = async (token) => {
    if (!token) {
      setAdminUser(null);
      setLoadingSession(false);
      return;
    }

    try {
      setLoadingSession(true);
      const response = await fetch(`${BASE_URL}/api/admin/auth/me`, {
        headers: buildAdminHeaders(token),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Session expired.");
      }

      setAdminUser(result.admin);
      setAdminToken(token);
      storeAdminToken(token);
    } catch (_error) {
      clearAdminToken();
      setAdminToken("");
      setAdminUser(null);
    } finally {
      setLoadingSession(false);
    }
  };

  useEffect(() => {
    validateSession(adminToken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onLoginChange = (event) => {
    setLoginForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const onLoginSubmit = async (event) => {
    event.preventDefault();

    if (!loginForm.username.trim() || !loginForm.password.trim()) {
      setStatus({ type: "error", message: "Username and password are required." });
      return;
    }

    try {
      setLoggingIn(true);
      setStatus({ type: "", message: "" });

      const response = await fetch(`${BASE_URL}/api/admin/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Login failed.");
      }

      storeAdminToken(result.token);
      setAdminToken(result.token);
      setAdminUser(result.admin);
      setStatus({ type: "success", message: result.message || "Logged in successfully." });
      setLoginForm(initialLoginState);
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Unable to sign in." });
    } finally {
      setLoggingIn(false);
    }
  };

  const onLogout = () => {
    clearAdminToken();
    setAdminToken("");
    setAdminUser(null);
    setStatus({ type: "", message: "" });
  };

  // Desktop/browser notifications for new unread messages
  useEffect(() => {
    if (!adminToken) return undefined;

    let prevCount = 0;
    let mounted = true;

    const requestPermission = async () => {
      if (!('Notification' in window)) return;
      if (Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch (_e) {
          // ignore
        }
      }
    };

    const check = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/contact-messages/count`, { headers: buildAdminHeaders(adminToken) });
        const data = await res.json();
        const count = Number(data.count || 0);
        if (!mounted) return;
        if (count > prevCount && Notification.permission === 'granted') {
          const diff = count - prevCount;
          const n = new Notification('New message' + (diff > 1 ? 's' : ''), {
            body: `You have ${diff} new message${diff > 1 ? 's' : ''}. Click to open inbox.`,
          });
          n.onclick = () => {
            try {
              window.focus();
              const el = document.getElementById('messages-inbox-root');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            } catch (_e) {}
          };
        }
        prevCount = count;
      } catch (_e) {
        // ignore
      }
    };

    requestPermission();
    check();
    const iv = setInterval(check, 20_000);
    return () => {
      mounted = false;
      clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  if (loadingSession) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-4xl items-center px-4 py-16 md:px-8">
        <div className="w-full rounded-[2rem] border border-white/20 bg-[var(--surface)] p-8 text-center text-[var(--text-soft)] shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg">
          Loading admin session...
        </div>
      </main>
    );
  }

  if (!adminUser) {
    return (
      <main className="mx-auto flex min-h-[80vh] max-w-6xl items-center px-4 py-16 md:px-8">
        <div className="grid w-full gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <motion.div
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-8 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
              <FaLock /> Secure Admin Access
            </p>
            <h1 className="mt-4 text-4xl font-black text-[var(--text)] md:text-5xl">Private Sign In</h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--text-soft)]">
              Sign in to manage the published profile photo, resume, contact information, and certifications.
            </p>
          </motion.div>

          <motion.form
            onSubmit={onLoginSubmit}
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-8 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <h2 className="text-2xl font-bold text-[var(--text)]">Sign in</h2>
            <div className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="username">
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  value={loginForm.username}
                  onChange={onLoginChange}
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                  placeholder="Admin username"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={loginForm.password}
                  onChange={onLoginChange}
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                  placeholder="Admin password"
                />
              </div>

              {status.message ? (
                <p className={`rounded-2xl px-4 py-3 text-sm ${status.type === "success" ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}>
                  {status.message}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loggingIn}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(20,184,166,0.22)] transition hover:scale-[1.01] disabled:opacity-70"
              >
                {loggingIn ? "Signing in..." : "Open Dashboard"}
              </button>
            </div>
          </motion.form>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 py-10 md:px-8">
      <div className="mx-auto max-w-6xl">
        <motion.div
          className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg md:p-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
                <FaLock /> Admin Dashboard
              </p>
              <h1 className="mt-4 text-3xl font-black text-[var(--text)] md:text-5xl">Published content manager</h1>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--text-soft)]">
                Manage the live portfolio content here. Changes are stored in the backend and are reflected on the public site immediately.
              </p>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/8 px-5 py-3 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
            >
              <FaSignOutAlt /> Log out
            </button>
          </div>

          <div className="mt-5 rounded-3xl border border-white/10 bg-black/5 px-5 py-4 text-sm text-[var(--text-soft)]">
            Signed in as <span className="font-semibold text-[var(--text)]">{adminUser.username}</span>.
          </div>
        </motion.div>

        <div className="mt-8 space-y-6">
          <Hero adminMode adminToken={adminToken} />
            <ProjectsAdmin adminToken={adminToken} />
            <SkillsAdmin adminToken={adminToken} />
            <EducationAdmin adminToken={adminToken} />
          <Resume adminMode adminToken={adminToken} />
          <Certifications adminMode adminToken={adminToken} />
          <Communities adminMode adminToken={adminToken} />
          <Contact adminMode adminToken={adminToken} />
          <MessagesInbox adminToken={adminToken} />
        </div>
      </div>
    </main>
  );
}

export default AdminDashboard;
