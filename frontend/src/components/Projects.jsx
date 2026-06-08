import { useEffect, useMemo, useState, useRef } from "react";
import { motion } from "framer-motion";
import SectionTitle from "./SectionTitle";
import ProjectModal from "./ProjectModal";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";
let socket = null;

function Projects({ showAll = false }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");

  useEffect(() => {
    let mounted = true;
    const fetchProjects = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/projects`);
        const data = await res.json();
        if (!mounted) return;
        setProjects(Array.isArray(data.projects) ? data.projects : []);
      } catch (_e) {
        if (!mounted) return;
        setProjects([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchProjects();
    // listen for live updates (socket.io)
    (async () => {
      try {
        const { io } = await import('socket.io-client');
        socket = io(BASE_URL);
        socket.on('projects:updated', () => {
          if (mounted) fetchProjects();
        });
      } catch (_e) {
        // socket.io-client not installed or failed - ignore
      }
    })();
    return () => {
      mounted = false;
      if (socket) socket.disconnect();
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(["All"]);
    projects.forEach((p) => p.category && set.add(p.category));
    return Array.from(set);
  }, [projects]);

  const visible = useMemo(() => {
    const source = showAll ? projects : projects.slice(0, 6);
    if (activeCategory === "All") return source;
    return source.filter((p) => p.category === activeCategory);
  }, [projects, activeCategory, showAll]);

  const [preview, setPreview] = useState(null);

  return (
    <section id="projects" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle eyebrow="Projects" title="Selected Work" subtitle="Project cards with technology stack, source code, and live demo links." />

        <div className="mb-8 flex flex-nowrap justify-start gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:justify-center sm:overflow-visible">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold tracking-wide transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black ${
                activeCategory === category
                  ? "border-white bg-white text-black shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_8px_24px_rgba(0,0,0,0.24)]"
                  : "border-black/70 bg-black/85 text-white hover:border-white hover:bg-black hover:shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {loading ? (
            <p className="text-center text-[var(--text-soft)]">Loading projects…</p>
          ) : (
            visible.map((project, index) => (
              <motion.article
                key={project.id}
                className="overflow-hidden rounded-3xl border border-white/20 bg-[var(--surface)] backdrop-blur-xl"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.06 }}
              >
                <div className="relative h-44 w-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))]">
                  {project.imageUrl ? (
                    <img src={`${BASE_URL}${project.imageUrl}`} alt={project.title} className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <div className="absolute inset-0 bg-black/10" />
                  )}
                  <p className="absolute bottom-3 left-4 text-xs font-bold uppercase tracking-[0.18em] text-white">{project.category || "Project"}</p>
                </div>

                <div className="p-5">
                  <h3 className="text-xl font-bold text-[var(--text)]">{project.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-soft)]">{project.description}</p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {(project.technologies || []).map((tech) => (
                      <span key={`${project.id}-${tech}`} className="rounded-full border border-white/30 px-2 py-1 text-xs font-medium text-[var(--text)]">{tech}</span>
                    ))}
                  </div>

                  <div className="mt-5 flex gap-3">
                    <a href={project.github || "#"} target="_blank" rel="noreferrer" className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white">
                      View Source
                    </a>
                    <a href={project.demo || "#"} target="_blank" rel="noreferrer" className="rounded-full border border-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent)]">
                      View Project
                    </a>
                    <button type="button" onClick={() => setPreview(project)} className="rounded-full border border-white/10 px-4 py-2 text-xs font-medium text-[var(--text)]">Preview</button>
                  </div>
                </div>
              </motion.article>
            ))
          )}
        </div>
        {preview ? <ProjectModal project={preview} onClose={() => setPreview(null)} /> : null}
      </div>
    </section>
  );
}

export default Projects;
