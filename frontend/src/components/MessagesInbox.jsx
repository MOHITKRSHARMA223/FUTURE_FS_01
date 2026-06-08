import { useEffect, useState, useRef } from "react";
import { buildAdminHeaders } from "../utils/adminAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

export default function MessagesInbox({ adminToken }) {
  const ROOT_ID = "messages-inbox-root";
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [customRange, setCustomRange] = useState({ from: "", to: "" });
  const [searchField, setSearchField] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [detailItem, setDetailItem] = useState(null);
  const [readFilter, setReadFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const pollRef = useRef(null);

  const fetchInbox = async () => {
    if (!adminToken) return;
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (typeFilter && typeFilter !== 'all') params.set('type', typeFilter);
      if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
      if (search) params.set('search', search);
      if (sortBy) params.set('sort', sortBy);

      const res = await fetch(`${BASE_URL}/api/inbox?${params.toString()}`, { headers: buildAdminHeaders(adminToken) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load inbox");
      setItems(data.items || []);
      setPages(data.pages || 1);
      setPage(data.page || 1);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load inbox");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!adminToken) return;
    fetchInbox();
    // polling every 20s
    pollRef.current = setInterval(fetchInbox, 20000);
    return () => clearInterval(pollRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  useEffect(() => {
    if (!adminToken) return;
    fetchInbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, typeFilter, statusFilter, sortBy]);

  const onExport = async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/inbox/export`, { headers: buildAdminHeaders(adminToken) });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Export failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "inbox.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message || "Unable to export inbox");
    }
  };

  const inferCategory = (it) => {
    if (it.category && it.category !== "") return it.category;
    const txt = `${it.subject || ""} ${it.message || ""} ${it.company || ""}`.toLowerCase();
    if (/support|help|error|issue|bug/.test(txt)) return "Support Requests";
    if (/business|partnership|partner|quote|pricing|pricing|inquiry/.test(txt)) return "Business Inquiries";
    if (/collab|collaboration|partner|work together/.test(txt)) return "Collaboration Requests";
    if (/intern(ship)?|job|hiring|position|apply|resume/.test(txt)) return "Internship/Job Inquiries";
    return it.source && it.source.toLowerCase().includes("email") ? "Emails" : "Contact Form Messages";
  };

  const inDateRange = (it) => {
    if (!it.createdAt) return false;
    const d = new Date(it.createdAt);
    const now = new Date();
    if (dateFilter === "today") {
      return d.toDateString() === now.toDateString();
    }
    if (dateFilter === "7") {
      return d >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    }
    if (dateFilter === "30") {
      return d >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }
    if (dateFilter === "month") {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    if (dateFilter === "year") {
      return d.getFullYear() === now.getFullYear();
    }
    if (dateFilter === "custom") {
      if (!customRange.from || !customRange.to) return true;
      const from = new Date(customRange.from);
      const to = new Date(customRange.to);
      return d >= from && d <= to;
    }
    return true;
  };

  const resetFilters = () => {
    setTypeFilter("all");
    setStatusFilter("all");
    setDateFilter("all");
    setCustomRange({ from: "", to: "" });
    setSearchField("all");
    setSearch("");
    setSortBy("newest");
  };

  const updateItem = async (id, patch) => {
    try {
      const res = await fetch(`${BASE_URL}/api/inbox/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...buildAdminHeaders(adminToken) },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Update failed");
      // server returns item in data.item or data.item
      const updated = data.item || data.item || data.updated || data;
      // merge updated into list
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...(updated || {}) } : it)));
    } catch (err) {
      alert(err.message || "Unable to update item");
    }
  };

  const deleteItem = async (id) => {
    if (!confirm("Delete this item?")) return;
    try {
      const res = await fetch(`${BASE_URL}/api/inbox/${id}`, {
        method: "DELETE",
        headers: buildAdminHeaders(adminToken),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Delete failed");
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err) {
      alert(err.message || "Unable to delete item");
    }
  };

  const onToggleRead = (it) => updateItem(it.id, { read: !it.read });
  const onToggleArchive = (it) => updateItem(it.id, { archived: !it.archived });

  const lowerSearch = search.trim().toLowerCase();
  const filtered = items
    .filter((it) => {
      if (typeFilter === "all") return true;
      const cat = inferCategory(it);
      if (typeFilter === "contact") return cat === "Contact Form Messages";
      if (typeFilter === "email") return cat === "Emails";
      if (typeFilter === "support") return cat === "Support Requests";
      if (typeFilter === "business") return cat === "Business Inquiries";
      if (typeFilter === "collaboration") return cat === "Collaboration Requests";
      if (typeFilter === "internship") return cat === "Internship/Job Inquiries";
      return true;
    })
    .filter((it) => {
      if (statusFilter === "all") return true;
      if (statusFilter === "unread") return !it.read;
      if (statusFilter === "read") return it.read;
      if (statusFilter === "starred") return !!it.starred;
      if (statusFilter === "important") return !!it.important;
      if (statusFilter === "archived") return !!it.archived;
      return true;
    })
    .filter((it) => inDateRange(it))
    .filter((it) => {
      if (!lowerSearch) return true;
      const hay = `${it.name || ""} ${it.email || ""} ${it.subject || ""} ${it.message || ""} ${it.phone || ""} ${it.company || ""}`.toLowerCase();
      if (searchField === "all") return hay.includes(lowerSearch);
      if (searchField === "name") return (it.name || "").toLowerCase().includes(lowerSearch);
      if (searchField === "email") return (it.email || "").toLowerCase().includes(lowerSearch);
      if (searchField === "subject") return (it.subject || "").toLowerCase().includes(lowerSearch);
      if (searchField === "message") return (it.message || "").toLowerCase().includes(lowerSearch);
      if (searchField === "phone") return (it.phone || "").toLowerCase().includes(lowerSearch);
      if (searchField === "company") return (it.company || "").toLowerCase().includes(lowerSearch);
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "newest") return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      if (sortBy === "oldest") return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      if (sortBy === "name-asc") return (a.name || "").localeCompare(b.name || "");
      if (sortBy === "name-desc") return (b.name || "").localeCompare(a.name || "");
      return 0;
    });

  const unreadItems = items.filter((it) => !it.read).slice(0, 5);

  const stats = {
    total: items.length,
    unread: items.filter((it) => !it.read).length,
    emails: items.filter((it) => inferCategory(it) === "Emails").length,
    contacts: items.filter((it) => inferCategory(it) === "Contact Form Messages").length,
    important: items.filter((it) => !!it.important).length,
    archived: items.filter((it) => !!it.archived).length,
  };

  return (
    <section id={ROOT_ID} className="rounded-[1rem] border border-white/10 bg-[var(--surface)] p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="mb-1 text-lg font-semibold">Unified Inbox</h2>
          <p className="text-sm text-[var(--text-soft)]">Manage all incoming communications in one place.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onExport} className="rounded-md bg-[var(--accent-2)] px-3 py-1 text-xs font-semibold text-white">Export CSV</button>
          <button onClick={resetFilters} className="rounded-md bg-white/6 px-3 py-1 text-xs">Reset Filters</button>
        </div>
      </div>

      {/* Stats cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg bg-white/5 p-3">
          <div className="text-sm text-[var(--text-soft)]">Total Messages</div>
          <div className="mt-1 text-xl font-bold">{stats.total}</div>
        </div>
        <div className="rounded-lg bg-white/5 p-3">
          <div className="text-sm text-[var(--text-soft)]">Unread</div>
          <div className="mt-1 text-xl font-bold">{stats.unread}</div>
        </div>
        <div className="rounded-lg bg-white/5 p-3">
          <div className="text-sm text-[var(--text-soft)]">Emails</div>
          <div className="mt-1 text-xl font-bold">{stats.emails}</div>
        </div>
        <div className="rounded-lg bg-white/5 p-3">
          <div className="text-sm text-[var(--text-soft)]">Contact Submissions</div>
          <div className="mt-1 text-xl font-bold">{stats.contacts}</div>
        </div>
        <div className="rounded-lg bg-white/5 p-3">
          <div className="text-sm text-[var(--text-soft)]">Important</div>
          <div className="mt-1 text-xl font-bold">{stats.important}</div>
        </div>
        <div className="rounded-lg bg-white/5 p-3">
          <div className="text-sm text-[var(--text-soft)]">Archived</div>
          <div className="mt-1 text-xl font-bold">{stats.archived}</div>
        </div>
      </div>

      {/* Filters and search */}
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="flex items-center gap-2">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-md bg-white/5 px-3 py-2 text-sm w-full">
            <option value="all">All Communications</option>
            <option value="contact">Contact Form Messages</option>
            <option value="email">Emails</option>
            <option value="support">Support Requests</option>
            <option value="business">Business Inquiries</option>
            <option value="collaboration">Collaboration Requests</option>
            <option value="internship">Internship/Job Inquiries</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-md bg-white/5 px-3 py-2 text-sm w-full">
            <option value="all">All Statuses</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
            <option value="starred">Starred</option>
            <option value="important">Important</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="rounded-md bg-white/5 px-3 py-2 text-sm w-full">
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>
      </div>

      {dateFilter === "custom" ? (
        <div className="mt-3 flex gap-2">
          <input type="date" value={customRange.from} onChange={(e) => setCustomRange((p) => ({ ...p, from: e.target.value }))} className="rounded-md bg-white/5 px-3 py-2 text-sm" />
          <input type="date" value={customRange.to} onChange={(e) => setCustomRange((p) => ({ ...p, to: e.target.value }))} className="rounded-md bg-white/5 px-3 py-2 text-sm" />
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2 w-full">
          <select value={searchField} onChange={(e) => setSearchField(e.target.value)} className="rounded-md bg-white/5 px-3 py-2 text-sm">
            <option value="all">All fields</option>
            <option value="name">Name</option>
            <option value="email">Email Address</option>
            <option value="subject">Subject</option>
            <option value="message">Message Content</option>
            <option value="phone">Phone Number</option>
            <option value="company">Company Name</option>
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${searchField === 'all' ? 'all fields' : searchField}`} className="flex-1 rounded-md bg-white/5 px-3 py-2 text-sm" />
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-md bg-white/5 px-3 py-2 text-sm">
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name-asc">Sender Name (A–Z)</option>
            <option value="name-desc">Sender Name (Z–A)</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={resetFilters} className="rounded-md bg-white/6 px-3 py-2 text-sm">Reset Filters</button>
        </div>
      </div>

      {loading ? (
        <p>Loading inbox...</p>
      ) : error ? (
        <p className="text-rose-400">{error}</p>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-lg border border-white/5 bg-black/6 p-6 text-center">
          <h3 className="text-lg font-semibold">No messages found</h3>
          <p className="mt-2 text-sm text-[var(--text-soft)]">No items match the selected filters. Try resetting filters or expanding your date range.</p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <button onClick={resetFilters} className="rounded-md bg-[var(--accent-2)] px-4 py-2 text-sm font-semibold text-white">Reset Filters</button>
            <button onClick={onExport} className="rounded-md bg-white/6 px-4 py-2 text-sm">Export All</button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 text-sm text-[var(--text-soft)]">Showing {Math.min((page-1)*limit+1, stats.total||0)} - {Math.min(page*limit, stats.total||0)} of {stats.total} results</div>
          <ul className="space-y-4 mt-4">
            {filtered.map((m) => (
            <li key={m.id} className={`rounded-lg border border-white/5 p-3 ${m.archived ? "bg-black/10" : "bg-black/5"}`}>
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex-1">
                  <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-semibold">{m.name}</div>
                      <div className="text-xs text-[var(--text-soft)]">&lt;{m.email}&gt;</div>
                      <div className="text-xs rounded-full bg-white/5 px-2 py-0.5 ml-2">{inferCategory(m)}</div>
                    </div>
                    <div className="ml-0 md:ml-2 text-sm text-[var(--text-muted)]">{m.subject}</div>
                    <div className="ml-0 md:ml-2 text-xs text-[var(--text-soft)]">{new Date(m.createdAt || m.created_at || m.created).toLocaleString()}</div>
                    <div>
                      {m.archived ? <span className="rounded-full bg-slate-500/70 px-2 py-0.5 text-[10px] font-semibold text-white">Archived</span> : null}
                      {!m.read ? <span className="ml-2 rounded-full bg-emerald-600/80 px-2 py-0.5 text-[10px] font-semibold text-white">Unread</span> : null}
                      {m.starred ? <span className="ml-2 rounded-full bg-yellow-500/80 px-2 py-0.5 text-[10px] font-semibold text-white">Starred</span> : null}
                      {m.important ? <span className="ml-2 rounded-full bg-rose-500/80 px-2 py-0.5 text-[10px] font-semibold text-white">Important</span> : null}
                    </div>
                  </div>
                  <div className="mt-2 text-sm text-[var(--text-soft)] line-clamp-3">{m.message}</div>
                </div>

                <div className="flex-shrink-0 flex flex-col items-end gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setDetailItem(m)} className="rounded-md bg-white/6 px-3 py-1 text-xs">Open</button>
                    <button onClick={() => onToggleRead(m)} className="rounded-md bg-blue-600/80 px-3 py-1 text-xs text-white">{m.read ? "Mark Unread" : "Mark Read"}</button>
                    <button onClick={() => updateItem(m.id, { starred: !m.starred })} className={`rounded-md px-3 py-1 text-xs ${m.starred ? 'bg-yellow-600/80 text-white' : 'bg-white/6'}`}>{m.starred ? 'Unstar' : 'Star'}</button>
                    <button onClick={() => updateItem(m.id, { important: !m.important })} className={`rounded-md px-3 py-1 text-xs ${m.important ? 'bg-rose-600/80 text-white' : 'bg-white/6'}`}>{m.important ? 'Unmark Important' : 'Mark Important'}</button>
                    <button onClick={() => onToggleArchive(m)} className="rounded-md bg-yellow-600/80 px-3 py-1 text-xs text-white">{m.archived ? 'Unarchive' : 'Archive'}</button>
                    <button onClick={() => deleteItem(m.id)} className="rounded-md bg-rose-600/80 px-3 py-1 text-xs text-white">Delete</button>
                  </div>
                </div>
              </div>
            </li>
          ))}
          </ul>

          {/* Pagination controls */}
          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-[var(--text-soft)]">Page {page} of {pages}</div>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p-1))} className="rounded-md bg-white/6 px-3 py-1 text-sm">Prev</button>
              <button disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p+1))} className="rounded-md bg-white/6 px-3 py-1 text-sm">Next</button>
              <select value={limit} onChange={(e)=>{ setLimit(Number(e.target.value)); setPage(1); }} className="rounded-md bg-white/5 px-2 py-1 text-sm">
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>
        </>
      )}

      {/* Unread summary moved below main inbox */}
      <div className="mt-6">
        <h3 className="mb-2 text-sm font-semibold">Unread Messages (summary)</h3>
        {unreadItems.length === 0 ? (
          <p className="text-sm text-[var(--text-soft)]">No unread messages.</p>
        ) : (
          <ul className="space-y-2">
            {unreadItems.map((u) => (
              <li key={u.id} className="flex items-center justify-between rounded-md border border-white/5 bg-black/6 p-2">
                <div className="text-sm">
                  <div className="font-semibold">{u.name} <span className="text-[10px] text-[var(--text-muted)]">{u.source}</span></div>
                  <div className="text-xs text-[var(--text-soft)]">{u.subject || (u.message || "").slice(0, 80)}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onToggleRead(u)} className="rounded-md bg-emerald-600/80 px-2 py-1 text-xs font-semibold text-white">Mark Read</button>
                  <button onClick={() => deleteItem(u.id)} className="rounded-md bg-rose-600/80 px-2 py-1 text-xs font-semibold text-white">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {detailItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-lg bg-[var(--surface)] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">{detailItem.subject || `${detailItem.name} — ${detailItem.email}`}</h3>
              <div className="flex gap-2">
                <button onClick={() => updateItem(detailItem.id, { read: !detailItem.read })} className="rounded-md bg-blue-600/80 px-3 py-1 text-xs text-white">{detailItem.read ? 'Mark Unread' : 'Mark Read'}</button>
                <button onClick={() => updateItem(detailItem.id, { starred: !detailItem.starred })} className={`rounded-md px-3 py-1 text-xs ${detailItem.starred ? 'bg-yellow-600/80 text-white' : 'bg-white/6'}`}>{detailItem.starred ? 'Unstar' : 'Star'}</button>
                <button onClick={() => updateItem(detailItem.id, { important: !detailItem.important })} className={`rounded-md px-3 py-1 text-xs ${detailItem.important ? 'bg-rose-600/80 text-white' : 'bg-white/6'}`}>{detailItem.important ? 'Unmark Important' : 'Mark Important'}</button>
                <button onClick={() => onToggleArchive(detailItem)} className="rounded-md bg-yellow-600/80 px-3 py-1 text-xs text-white">{detailItem.archived ? 'Unarchive' : 'Archive'}</button>
                <button onClick={() => { deleteItem(detailItem.id); setDetailItem(null); }} className="rounded-md bg-rose-600/80 px-3 py-1 text-xs text-white">Delete</button>
                <button onClick={() => setDetailItem(null)} className="rounded-md bg-white/6 px-3 py-1 text-xs">Close</button>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <div className="text-sm text-[var(--text-soft)]">From: <span className="font-semibold">{detailItem.name}</span> &lt;{detailItem.email}&gt;</div>
              {detailItem.phone ? <div className="text-sm text-[var(--text-soft)]">Phone: <span className="font-semibold">{detailItem.phone}</span></div> : null}
              {detailItem.company ? <div className="text-sm text-[var(--text-soft)]">Company: <span className="font-semibold">{detailItem.company}</span></div> : null}
              <div className="pt-2 whitespace-pre-wrap text-sm">{detailItem.message}</div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
