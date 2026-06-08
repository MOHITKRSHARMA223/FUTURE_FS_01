import { motion } from "framer-motion";

function SectionTitle({ eyebrow, title, subtitle }) {
  return (
    <motion.div
      className="mx-auto mb-10 max-w-3xl text-center"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.5 }}
    >
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-[var(--accent)]">{eyebrow}</p>
      <h2 className="text-3xl font-bold leading-tight text-[var(--text)] md:text-4xl">{title}</h2>
      {subtitle ? <p className="mt-3 text-sm text-[var(--text-soft)] md:text-base">{subtitle}</p> : null}
    </motion.div>
  );
}

export default SectionTitle;
