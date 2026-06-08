import { motion } from "framer-motion";

function Loader() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--bg)]">
      <motion.div
        className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-6 py-4 backdrop-blur-md"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
      >
        <motion.span
          className="h-3 w-3 rounded-full bg-[var(--accent)]"
          animate={{ y: [0, -8, 0] }}
          transition={{ repeat: Infinity, duration: 0.7, ease: "easeInOut" }}
        />
        <motion.span
          className="h-3 w-3 rounded-full bg-[var(--accent-2)]"
          animate={{ y: [0, -8, 0] }}
          transition={{ repeat: Infinity, duration: 0.7, delay: 0.12, ease: "easeInOut" }}
        />
        <motion.p className="font-semibold tracking-wide text-[var(--text)]">Loading Portfolio...</motion.p>
      </motion.div>
    </div>
  );
}

export default Loader;
