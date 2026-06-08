import React from 'react';

export default function ProjectModal({ project, onClose }) {
  if (!project) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="max-w-3xl rounded-2xl bg-[var(--surface)] p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-2xl font-bold">{project.title}</h3>
        <p className="mt-2 text-sm text-[var(--text-soft)]">{project.description}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {project.gallery && project.gallery.length ? project.gallery.map((g, i) => (
            <img key={i} src={g.url || `${project.imageUrl}/gallery/${i}`} alt={`${project.title} screenshot ${i+1}`} className="h-40 w-full object-cover rounded" />
          )) : (project.imageUrl ? <img src={project.imageUrl} alt={project.title} className="h-40 w-full object-cover rounded" /> : null)}
        </div>
        <div className="mt-4 flex gap-3">
          {project.github ? <a href={project.github} target="_blank" rel="noreferrer" className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white">View Source</a> : null}
          {project.demo ? <a href={project.demo} target="_blank" rel="noreferrer" className="rounded-full border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">View Project</a> : null}
        </div>
      </div>
    </div>
  );
}
