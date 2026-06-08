import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import SectionTitle from "./SectionTitle";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

function SkillCard({ skill }) {
  return (
    <motion.div
      layout
      whileHover={{ scale: 1.03 }}
      className="group relative rounded-xl border border-white/10 bg-white/5 p-4"
    >
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 flex-none rounded-lg bg-white/5 p-2 text-[var(--text)]">
          {skill.icon ? <img src={skill.icon} alt="" className="h-8 w-8 object-contain" /> : <div className="h-8 w-8 rounded bg-white/10" />}
        </div>
        <div>
          <div className="font-semibold text-[var(--text)]">{skill.name}</div>
          <div className="text-sm text-[var(--text-soft)]">{skill.level}</div>
        </div>
      </div>
    </motion.div>
  );
}

function Skills() {
  const [skills, setSkills] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    let mounted = true;
    const fetchSkills = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/skills`);
        const data = await res.json();
        if (!mounted) return;
        setSkills(data.skills || []);
        setCategories(['All', ...(data.categories || [])]);
      } catch (e) {
        // ignore
      }
    };

    fetchSkills();

    // SSE subscribe
    const es = new EventSource(`${BASE_URL}/api/skills/stream`);
    es.addEventListener('skills-updated', (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (mounted) setSkills(payload.skills || []);
      } catch (_e) {}
    });
    es.onerror = () => es.close();

    return () => {
      mounted = false;
      es.close();
    };
  }, []);

  const visible = filter === 'All' ? skills : skills.filter(s => s.category === filter);

  return (
    <section id="skills" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle eyebrow="Skills" title="Technical Expertise" subtitle="My up-to-date technical skills." />

        <motion.article className="rounded-3xl border border-white/20 bg-[var(--surface)] p-6 backdrop-blur-lg">
          <div className="mb-4 flex flex-nowrap gap-3 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible">
            {categories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold tracking-wide transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black ${
                  filter === cat
                    ? 'border-white bg-white text-black shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_8px_24px_rgba(0,0,0,0.24)]'
                    : 'border-black/70 bg-black/85 text-white hover:border-white hover:bg-black hover:shadow-[0_6px_18px_rgba(0,0,0,0.35)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {visible.map(skill => (
              <SkillCard key={skill.id} skill={skill} />
            ))}
          </div>
        </motion.article>
      </div>
    </section>
  );
}

export default Skills;
