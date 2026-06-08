import { useEffect, useState, useRef } from 'react';
import { FaPlus, FaTrash, FaEdit, FaGripVertical } from 'react-icons/fa';
import { buildAdminHeaders } from '../utils/adminAuth';
// dnd-kit imports are loaded dynamically at runtime to allow a fallback
// when the packages are not installed in the environment.

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000';

function SortableItem({ id, skill, onEdit, onDelete, dragProps }) {
  // dragProps is optional; when using dnd-kit it contains ref/attributes/listeners/style
  const Inner = (
    <div className="flex items-center justify-between gap-3 rounded bg-white/3 p-2 mb-2" {...(dragProps?.attrs||{})} style={dragProps?.style} ref={dragProps?.ref}>
      <div className="flex items-center gap-3">
        <div className="px-2 text-sm text-[var(--text-soft)] cursor-move">{dragProps?.handle || <FaGripVertical />}</div>
        <div className="font-medium">{skill.name}</div>
        <div className="text-sm text-[var(--text-soft)]">{skill.category}</div>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={()=>onEdit(skill)} className="px-2 py-1 rounded bg-white/5"><FaEdit/></button>
        <button onClick={()=>onDelete(skill.id)} className="px-2 py-1 rounded bg-rose-600/20 text-rose-300"><FaTrash/></button>
      </div>
    </div>
  );
  return Inner;
}

function SkillsAdmin({ adminToken }) {
  const [skills, setSkills] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name:'', category:'Frontend', icon:'', level:'' });
  const [status, setStatus] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);

  const headers = buildAdminHeaders(adminToken);
  const fileRef = useRef();

  const fetchSkills = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/skills`);
      const data = await res.json();
      setSkills(data.skills || []);
      setCategories(data.categories || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(()=>{ fetchSkills(); }, []);

  const showStatus = (type,message,timeout=3000) => {
    setStatus({type,message});
    setTimeout(()=>setStatus(null), timeout);
  };

  const onChange = (e) => setForm(f=>({...f,[e.target.name]:e.target.value}));

  const uploadIcon = async (file) => {
    if (!file) return '';
    const fd = new FormData();
    fd.append('icon', file);
    setUploading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/skills/upload-icon`, { method: 'POST', headers: headers, body: fd });
      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      return data.url;
    } finally { setUploading(false); }
  };

  const onCreate = async () => {
    if (!form.name.trim()) { showStatus('error','Name required'); return; }
    try {
      setLoading(true);
      let iconUrl = form.icon;
      const file = fileRef.current?.files?.[0];
      if (file) {
        iconUrl = await uploadIcon(file);
      }
      const payload = { ...form, icon: iconUrl };
      const res = await fetch(`${BASE_URL}/api/skills`, { method:'POST', headers:{'Content-Type':'application/json', ...headers}, body: JSON.stringify(payload)});
      if (!res.ok) throw new Error('Create failed');
      showStatus('success','Skill added');
      setForm({ name:'', category:categories[0]||'Frontend', icon:'', level:'' });
      if (fileRef.current) fileRef.current.value = null;
      setPreview(null);
      fetchSkills();
    } catch (e) { showStatus('error', e.message || 'Create failed'); } finally { setLoading(false); }
  };

  const onUpdate = async () => {
    if (!editing) return;
    try {
      setLoading(true);
      let iconUrl = form.icon;
      const file = fileRef.current?.files?.[0];
      if (file) iconUrl = await uploadIcon(file);
      const res = await fetch(`${BASE_URL}/api/skills/${editing}`, { method:'PUT', headers:{'Content-Type':'application/json', ...headers}, body: JSON.stringify({...form, icon: iconUrl})});
      if (!res.ok) throw new Error('Update failed');
      showStatus('success','Skill updated');
      setEditing(null); setForm({ name:'', category:categories[0]||'Frontend', icon:'', level:'' }); setPreview(null); fetchSkills();
    } catch (e) { showStatus('error', e.message || 'Update failed'); } finally { setLoading(false); }
  };

  const onEdit = (s) => { setEditing(s.id); setForm({ name:s.name, category:s.category, icon:s.icon||'', level:s.level||'' }); setPreview(s.icon||null); };

  const onDelete = async (id) => {
    if (!confirm('Delete skill?')) return;
    try {
      const res = await fetch(`${BASE_URL}/api/skills/${id}`, { method:'DELETE', headers: headers });
      if (!res.ok) throw new Error('Delete failed');
      showStatus('success','Deleted');
      fetchSkills();
    } catch (e) { showStatus('error', e.message || 'Delete failed'); }
  };

  const onReorder = async (ids) => {
    try {
      await fetch(`${BASE_URL}/api/skills/reorder`, { method:'PATCH', headers:{'Content-Type':'application/json', ...headers}, body: JSON.stringify({ ids }) });
    } catch (_e) { showStatus('error','Reorder failed'); }
  };

  // Dynamic load dnd-kit. If it's not available the UI will fall back to HTML5 DnD.
  const [dndKit, setDndKit] = useState(null);
  useEffect(()=>{
    let mounted = true;
    (async ()=>{
      try {
      const coreName = ['@dnd-kit','core'].join('/');
      const sortableName = ['@dnd-kit','sortable'].join('/');
      const utilitiesName = ['@dnd-kit','utilities'].join('/');
      const core = await import(coreName);
      const sortable = await import(sortableName);
      const utilities = await import(utilitiesName);
        if (!mounted) return;
        setDndKit({ ...core, ...sortable, CSS: utilities.CSS });
      } catch (e) {
        setDndKit(null);
      }
    })();
    return ()=>{ mounted = false; };
  },[]);

  const handleDndEnd = (event) => {
    const { active, over } = event;
    if (!over) return;
    if (active.id !== over.id) {
      const oldIndex = skills.findIndex(s=>s.id===active.id);
      const newIndex = skills.findIndex(s=>s.id===over.id);
      const next = dndKit.arrayMove(skills, oldIndex, newIndex);
      setSkills(next);
      onReorder(next.map(s=>s.id));
    }
  };

  const onFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f) setPreview(URL.createObjectURL(f));
  };

  return (
    <div className="mt-6 rounded-2xl border border-white/10 bg-white/3 p-6">
      <h3 className="mb-4 text-lg font-bold">Technical Expertise</h3>

      {status ? <div className={`mb-3 px-4 py-2 rounded ${status.type==='success'?'bg-emerald-600/20 text-emerald-200':'bg-rose-600/20 text-rose-200'}`}>{status.message}</div> : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input name="name" value={form.name} onChange={onChange} placeholder="Skill name" className="rounded px-3 py-2" />
        <select name="category" value={form.category} onChange={onChange} className="rounded px-3 py-2">
          {categories.map(c=> <option key={c} value={c}>{c}</option>)}
        </select>
        <input name="level" value={form.level} onChange={onChange} placeholder="Level (e.g. Expert)" className="rounded px-3 py-2" />
        <input name="icon" value={form.icon} onChange={onChange} placeholder="Icon URL (optional)" className="rounded px-3 py-2" />
        <input ref={fileRef} onChange={onFileChange} type="file" accept="image/*" className="rounded px-3 py-2" />
        {preview ? <img src={preview} alt="preview" className="h-10 w-10 rounded" /> : null}
        {editing ? (
          <button onClick={onUpdate} disabled={loading} className="rounded bg-[var(--accent-2)] px-3 py-2 text-white">Save</button>
        ) : (
          <button onClick={onCreate} disabled={loading} className="rounded bg-[var(--accent-2)] px-3 py-2 text-white">Add <FaPlus /></button>
        )}
      </div>

      <div className="space-y-2">
        {loading ? <div>Loading...</div> : (
          dndKit ? (
            <dndKit.DndContext sensors={dndKit.useSensors(dndKit.useSensor(dndKit.PointerSensor))} collisionDetection={dndKit.closestCenter} onDragEnd={handleDndEnd}>
              <dndKit.SortableContext items={skills.map(s=>s.id)} strategy={dndKit.verticalListSortingStrategy}>
                {skills.map(s=> {
                  const SortableItemDnd = (props)=>{
                    const {attributes, listeners, setNodeRef, transform, transition} = dndKit.useSortable({ id: props.skill.id });
                    const style = { transform: dndKit.CSS.Transform.toString(transform), transition };
                    const dragProps = { attrs: attributes, listeners, ref: setNodeRef, style, handle: <FaGripVertical/> };
                    return <SortableItem {...props} dragProps={dragProps} />;
                  };
                  return <SortableItemDnd key={s.id} skill={s} onEdit={onEdit} onDelete={onDelete} />
                })}
              </dndKit.SortableContext>
            </dndKit.DndContext>
          ) : (
            // HTML5 drag-and-drop fallback
            <div>
              {skills.map((s,i)=> (
                <div key={s.id} draggable onDragStart={(e)=>{ e.dataTransfer.setData('text/plain', s.id); }} onDragOver={(e)=>e.preventDefault()} onDrop={(e)=>{
                  e.preventDefault();
                  const fromId = e.dataTransfer.getData('text/plain');
                  const toId = s.id;
                  const copy = Array.from(skills);
                  const fromIndex = copy.findIndex(x=>x.id===fromId);
                  const toIndex = copy.findIndex(x=>x.id===toId);
                  if (fromIndex === -1 || toIndex === -1) return;
                  const [m] = copy.splice(fromIndex,1);
                  copy.splice(toIndex,0,m);
                  setSkills(copy);
                  onReorder(copy.map(x=>x.id));
                }} className="flex items-center justify-between gap-3 rounded bg-white/3 p-2 mb-2">
                  <div className="flex items-center gap-3">
                    <div className="px-2 text-sm text-[var(--text-soft)]"><FaGripVertical/></div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-sm text-[var(--text-soft)]">{s.category}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={()=>onEdit(s)} className="px-2 py-1 rounded bg-white/5"><FaEdit/></button>
                    <button onClick={()=>onDelete(s.id)} className="px-2 py-1 rounded bg-rose-600/20 text-rose-300"><FaTrash/></button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}

export default SkillsAdmin;
