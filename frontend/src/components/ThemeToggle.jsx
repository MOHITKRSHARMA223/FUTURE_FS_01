import { FaMoon, FaSun } from "react-icons/fa";

function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="rounded-full border border-white/30 bg-white/10 p-2 text-[var(--text)] backdrop-blur-md transition hover:scale-105"
      aria-label="Toggle dark and light mode"
    >
      {theme === "dark" ? <FaSun /> : <FaMoon />}
    </button>
  );
}

export default ThemeToggle;
