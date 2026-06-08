import { useEffect, useState } from "react";
import { buildAdminHeaders } from "../utils/adminAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

export default function UnreadEmailBox({ adminToken }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchUnread = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${BASE_URL}/api/contact-messages/unread`, {
        headers: buildAdminHeaders(adminToken),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed");
      setMessages((data.messages || []).slice(0, 5));
    } catch (err) {
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!adminToken) return;
    fetchUnread();
    const iv = setInterval(fetchUnread, 30_000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  const onMarkRead = async (id) => {
    try {
      await fetch(`${BASE_URL}/api/contact-messages/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...buildAdminHeaders(adminToken) },
        body: JSON.stringify({ read: true }),
      });
      setMessages((prev) => prev.filter((m) => String(m._id || m.id) !== String(id)));
    } catch (err) {
      // ignore
    }
  };

  const openInbox = () => {
    const el = document.getElementById("messages-inbox-root");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="rounded-[1rem] border border-white/10 bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Unread Messages</h3>
        <div className="text-xs text-[var(--text-soft)]">{loading ? "..." : `${messages.length}`} new</div>
      </div>

      <div className="mt-3 space-y-3">
        {messages.length === 0 ? (
          <div className="text-sm text-[var(--text-soft)]">No unread messages.</div>
        ) : (
          messages.map((m) => (
            <div key={m._id || m.id} className="flex items-start justify-between gap-3">
              <div className="text-sm">
                <div className="font-semibold">{m.name}</div>
                <div className="text-xs text-[var(--text-soft)]">{m.email}</div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button onClick={() => onMarkRead(m._id || m.id)} className="rounded-full bg-blue-600/80 px-3 py-1 text-xs text-white">Mark Read</button>
                <button onClick={openInbox} className="rounded-full bg-white/8 px-3 py-1 text-xs">Open Inbox</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
