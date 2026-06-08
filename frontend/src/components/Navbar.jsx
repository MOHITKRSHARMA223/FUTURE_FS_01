import { Link, NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import ThemeToggle from "./ThemeToggle";
import { useEffect, useState } from "react";
import { getStoredAdminToken, buildAdminHeaders } from "../utils/adminAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

const navItems = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Skills", href: "#skills" },
  { label: "Projects", href: "#projects" },
  { label: "Resume", href: "#resume" },
  { label: "Certifications", href: "#certifications" },
  { label: "Communities", href: "#communities" },
  { label: "Contact", href: "#contact" },
];

function Navbar({ theme, onToggleTheme }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();
  const adminToken = getStoredAdminToken();

  useEffect(() => {
    let mounted = true;
    let iv = null;
    const fetchCount = async () => {
      if (!adminToken) return setUnreadCount(0);
      try {
        const res = await fetch(`${BASE_URL}/api/contact-messages/count`, { headers: buildAdminHeaders(adminToken) });
        const data = await res.json();
        if (res.ok && mounted) setUnreadCount(Number(data.count || 0));
      } catch (_e) {
        if (mounted) setUnreadCount(0);
      }
    };

    fetchCount();
    iv = setInterval(fetchCount, 30_000);
    return () => {
      mounted = false;
      if (iv) clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAnchorNav = (targetId) => {
    if (location.pathname !== "/") {
      return;
    }

    const element = document.querySelector(targetId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <motion.header
      className="sticky top-0 z-50 mx-auto w-full max-w-7xl px-4 pt-4 md:px-8"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <nav className="flex items-center justify-between rounded-2xl border border-white/25 bg-[var(--surface)] px-4 py-3 backdrop-blur-xl md:px-6">
        <Link to="/" className="text-base font-black uppercase tracking-[0.18em] text-[var(--text)] md:text-lg">
          MK Sharma
        </Link>

        <div className="hidden items-center gap-5 md:flex">
          {location.pathname === "/" &&
            navItems.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => handleAnchorNav(item.href)}
                className="text-sm font-medium text-[var(--text-soft)] transition hover:text-[var(--text)]"
              >
                {item.label}
              </button>
            ))}

          {location.pathname !== "/" && (
            <>
              <NavLink to="/" className="text-sm font-medium text-[var(--text-soft)] transition hover:text-[var(--text)]">
                Home
              </NavLink>
              <NavLink
                to="/projects"
                className="text-sm font-medium text-[var(--text-soft)] transition hover:text-[var(--text)]"
              >
                Projects
              </NavLink>
            </>
          )}

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {unreadCount > 0 && (
            <div className="ml-2 inline-flex items-center justify-center rounded-full bg-rose-600 px-2 py-1 text-xs font-semibold text-white">
              {unreadCount}
            </div>
          )}
        </div>

        <div className="md:hidden">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </nav>
    </motion.header>
  );
}

export default Navbar;
