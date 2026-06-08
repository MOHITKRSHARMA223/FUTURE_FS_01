import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Loader from "./components/Loader";
import ScrollToTopButton from "./components/ScrollToTopButton";
import Footer from "./components/Footer";
import HomePage from "./pages/HomePage";
import ProjectsPage from "./pages/ProjectsPage";
import AdminDashboard from "./pages/AdminDashboard";
import { getStoredAdminToken } from "./utils/adminAuth";

function App() {
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const [adminToken, setAdminToken] = useState(() => getStoredAdminToken());
  const location = useLocation();

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  return (
    <div className="app-bg min-h-screen">
      <AnimatePresence>{loading ? <Loader key="loader" /> : null}</AnimatePresence>

      {!loading ? (
        <>
          <Navbar theme={theme} onToggleTheme={toggleTheme} adminToken={adminToken} />
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/admin" element={<AdminDashboard adminToken={adminToken} setAdminToken={setAdminToken} />} />
            </Routes>
            <Footer />
          </motion.div>
          <ScrollToTopButton />
        </>
      ) : null}
    </div>
  );
}

export default App;
