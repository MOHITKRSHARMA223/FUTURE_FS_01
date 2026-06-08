import { useEffect, useState, useRef } from "react";
import { FaPlus, FaTrash, FaEdit, FaArrowUp, FaArrowDown } from "react-icons/fa";
import SectionTitle from "./SectionTitle";
import { buildAdminHeaders } from "../utils/adminAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

function ProjectsAdmin({ adminToken }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: "", description: "", category: "", technologies: "", github: "", demo: "", status: "completed", featured: false });
  const [imageFile, setImageFile] = useState(null);

  const headers = buildAdminHeaders(adminToken);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/projects`);
      const data = await res.json();
      setProjects(Array.isArray(data.projects) ? data.projects : []);
    } catch (_e) {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((p) => ({ ...p, [name]: type === "checkbox" ? checked : value }));
  };

  const move = async (id, dir) => {
    const idx = projects.findIndex((p) => p.id === id);
    if (idx === -1) return;
    const copy = projects.slice();
    const to = dir === "up" ? Math.max(0, idx - 1) : Math.min(copy.length - 1, idx + 1);
    if (to === idx) return;
    const [moved] = copy.splice(idx, 1);
    copy.splice(to, 0, moved);

    const orderedIds = copy.map((p) => p.id);
    try {
      const res = await fetch(`${BASE_URL}/api/projects/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ orderedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Reorder failed");
      setProjects(Array.isArray(data.projects) ? data.projects : copy);
    } catch (err) {
      alert(err.message || "Reorder failed");
      fetchProjects();
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ title: "", description: "", category: "", technologies: "", github: "", demo: "", status: "completed", featured: false });
    setImageFile(null);
  };

  const openEdit = (project) => {
    setEditing(project.id);
    setForm({ title: project.title, description: project.description, category: project.category || "", technologies: (project.technologies||[]).join(", "), github: project.github || "", demo: project.demo || "", status: project.status || "completed", featured: project.featured || false });
    setImageFile(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) return alert('Title and description required');

    const fd = new FormData();
    fd.append('title', form.title);
    fd.append('description', form.description);
    fd.append('category', form.category);
    fd.append('technologies', form.technologies);
    fd.append('github', form.github);
    fd.append('demo', form.demo);
    fd.append('status', form.status);
    fd.append('featured', form.featured ? '1' : '0');
    if (imageFile) fd.append('projectImage', imageFile);

    try {
      const url = editing ? `${BASE_URL}/api/projects/${editing}` : `${BASE_URL}/api/projects`;
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { ...headers }, body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed');
      fetchProjects();
      setEditing(null);
      setImageFile(null);
      alert(data.message || 'Saved');
    } catch (err) {
      alert(err.message || 'Save failed');
    }
  };

  const doDelete = async (id) => {
    if (!confirm('Permanently delete this project?')) return;
    try {
      const res = await fetch(`${BASE_URL}/api/projects/${id}`, { method: 'DELETE', headers: { ...headers } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Delete failed');
      fetchProjects();
      alert(data.message || 'Deleted');
    } catch (err) {
      alert(err.message || 'Delete failed');
    }
  };

  // drag-and-drop handlers (HTML5) for reorder
  const dragIndex = useRef(-1);
  const onDragStart = (e, index) => {
    dragIndex.current = index;
    e.dataTransfer.effectAllowed = 'move';
  };
  const onDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };
  const onDrop = async (e, index) => {
    e.preventDefault();
    const from = dragIndex.current;
    const to = index;
    if (from === -1 || from === to) return;
    const copy = projects.slice();
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    const orderedIds = copy.map((p) => p.id);
    try {
      const res = await fetch(`${BASE_URL}/api/projects/reorder`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ orderedIds }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Reorder failed');
      setProjects(Array.isArray(data.projects) ? data.projects : copy);
    } catch (err) {
      alert(err.message || 'Reorder failed');
      fetchProjects();
    } finally {
      dragIndex.current = -1;
    }
  };

  return (
    <section className="mt-6 rounded-3xl border border-white/10 bg-black/5 p-6">
      <SectionTitle eyebrow="Admin" title="Projects Manager" subtitle="Add, edit, reorder, and remove projects (admin only)." />

      <div className="mt-4 flex items-center justify-between">
        <div className="text-sm text-[var(--text-soft)]">Manage live projects visible on the public site.</div>
        <div className="flex items-center gap-2">
          <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white"><FaPlus /> New Project</button>
        </div>
      </div>

      <div className="mt-6">
        {loading ? <p className="text-[var(--text-soft)]">Loading…</p> : (
          <div className="space-y-4">
            {projects.map((p, idx) => (
              <div key={p.id} draggable onDragStart={(e) => onDragStart(e, idx)} onDragOver={(e) => onDragOver(e, idx)} onDrop={(e) => onDrop(e, idx)} className="flex items-center justify-between rounded-xl border border-white/10 bg-[var(--surface)] p-3">
                <div>
                  <div className="font-semibold text-[var(--text)]">{p.title} {p.featured ? <span className="ml-2 inline-block rounded px-2 py-0.5 text-xs bg-amber-500/20 text-amber-300">Featured</span> : null}</div>
                  <div className="text-xs text-[var(--text-soft)]">{p.category} • {p.technologies?.join(', ')}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => move(p.id, 'up')} className="p-2 rounded-full bg-white/6"><FaArrowUp /></button>
                  <button onClick={() => move(p.id, 'down')} className="p-2 rounded-full bg-white/6"><FaArrowDown /></button>
                  <button onClick={() => openEdit(p)} className="p-2 rounded-full bg-white/6"><FaEdit /></button>
                  <button onClick={() => doDelete(p.id)} className="p-2 rounded-full bg-rose-600/10 text-rose-300"><FaTrash /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6">
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <input name="title" value={form.title} onChange={onChange} placeholder="Project Title" className="rounded-xl border border-white/10 bg-white/6 px-3 py-2" />
            <input name="category" value={form.category} onChange={onChange} placeholder="Category" className="rounded-xl border border-white/10 bg-white/6 px-3 py-2" />
          </div>
          <textarea name="description" value={form.description} onChange={onChange} placeholder="Description" className="w-full rounded-xl border border-white/10 bg-white/6 px-3 py-2" rows={4} />
          <input name="technologies" value={form.technologies} onChange={onChange} placeholder="Technologies (comma separated)" className="rounded-xl border border-white/10 bg-white/6 px-3 py-2" />
          <div className="grid gap-3 md:grid-cols-2">
            <input name="github" value={form.github} onChange={onChange} placeholder="GitHub URL" className="rounded-xl border border-white/10 bg-white/6 px-3 py-2" />
            <input name="demo" value={form.demo} onChange={onChange} placeholder="Live Demo URL" className="rounded-xl border border-white/10 bg-white/6 px-3 py-2" />
          </div>
          <div className="flex items-center gap-3">
            <select name="status" value={form.status} onChange={onChange} className="rounded-xl border border-white/10 bg-white/6 px-3 py-2">
              <option value="completed">Completed</option>
              <option value="ongoing">Ongoing</option>
              <option value="upcoming">Upcoming</option>
            </select>
            <label className="inline-flex items-center gap-2"><input type="checkbox" name="featured" checked={form.featured} onChange={onChange} /> Featured</label>
            <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files && e.target.files[0])} />
            <button type="submit" className="ml-auto rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white">{editing ? 'Update' : 'Create'}</button>
          </div>
        </form>
      </div>
    </section>
  );
}

export default ProjectsAdmin;
