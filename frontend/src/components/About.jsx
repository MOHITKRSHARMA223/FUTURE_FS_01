import { motion } from "framer-motion";
import SectionTitle from "./SectionTitle";

function About() {
  return (
    <section id="about" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle
          eyebrow="About Me"
          title="Professional Summary & Career Vision"
          subtitle="Building scalable products while continuously growing as a full stack engineer."
        />

        <div className="grid gap-6 md:grid-cols-2">
          <motion.article
            className="rounded-3xl border border-white/20 bg-[var(--surface)] p-6 backdrop-blur-xl"
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h3 className="text-lg font-bold text-[var(--text)]">Professional Summary</h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-soft)]">
              I am a full stack web developer focused on crafting reliable, maintainable, and high-performing applications.
              I enjoy transforming complex requirements into elegant user experiences backed by robust APIs.
            </p>
            <h4 className="mt-5 text-base font-semibold text-[var(--text)]">Career Goals</h4>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-soft)]">
              My goal is to contribute to impactful products as a software engineer, strengthen system design expertise,
              and collaborate with teams that value quality, innovation, and growth.
            </p>
          </motion.article>

          <motion.article
            className="rounded-3xl border border-white/20 bg-[var(--surface)] p-6 backdrop-blur-xl"
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
          >
            <h3 className="text-lg font-bold text-[var(--text)]">Education</h3>
            <p className="mt-3 text-sm text-[var(--text-soft)]">
              Bachelor of Technology (BTech), Computer Science
            </p>
            <p className="text-sm text-[var(--text-soft)]">Current Student</p>

            <h4 className="mt-5 text-base font-semibold text-[var(--text)]">Interests & Achievements</h4>
            <ul className="mt-2 space-y-2 text-sm text-[var(--text-soft)]">
              <li>• Full stack development and product engineering</li>
              <li>• Competitive programming and DSA practice</li>
              <li>• Building internship and client-ready projects</li>
              <li>• Continuous learning through open-source collaboration</li>
            </ul>
          </motion.article>
        </div>
      </div>
    </section>
  );
}

export default About;
