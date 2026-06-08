import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  FaArrowDown,
  FaArrowUp,
  FaEdit,
  FaExternalLinkAlt,
  FaGripLines,
  FaSave,
  FaSyncAlt,
  FaTrash,
  FaUsers,
} from "react-icons/fa";
import SectionTitle from "./SectionTitle";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const initialFormState = {
  communityName: "",
  organizationName: "",
  role: "",
  description: "",
  websiteUrl: "",
  joinDate: "",
};

const formatDate = (value) => {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value));
  } catch (_e) {
    return "";
  }
};

const isAllowedImage = (file) => {
  if (!file) return false;
  const extensionMatch = /\.(jpg|jpeg|png|webp)$/i.test(file.name);
  return ACCEPTED_IMAGE_TYPES.has(file.type) || extensionMatch;
};

function Communities({ adminMode = false, adminToken = "" }) {
  const [communities, setCommunities] = useState([]);
  const [formData, setFormData] = useState(initialFormState);
  const [selectedImage, setSelectedImage] = useState(null);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [status, setStatus] = useState({ type: "", message: "" });
  const [draggingId, setDraggingId] = useState("");

  const canManage = adminMode && !!adminToken;

  const loadCommunities = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BASE_URL}/api/communities`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load communities.");
      }

      setCommunities(result.communities || []);
      setStatus((prev) => (prev.type === "error" ? { type: "", message: "" } : prev));
    } catch (error) {
      setCommunities([]);
      setStatus({ type: "error", message: error.message || "Unable to load communities." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const previewImageUrl = useMemo(() => {
    if (!selectedImage) return "";
    return URL.createObjectURL(selectedImage);
  }, [selectedImage]);

  useEffect(() => {
    return () => {
      if (previewImageUrl) URL.revokeObjectURL(previewImageUrl);
    };
  }, [previewImageUrl]);

  const onChange = (event) => {
    setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const onImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedImage(null);
      return;
    }

    if (!isAllowedImage(file)) {
      setSelectedImage(null);
      setStatus({ type: "error", message: "Only JPG, JPEG, PNG, and WEBP images are allowed." });
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setSelectedImage(null);
      setStatus({ type: "error", message: "Image size must be 8MB or less." });
      event.target.value = "";
      return;
    }

    setSelectedImage(file);
  };

  const resetForm = () => {
    setFormData(initialFormState);
    setSelectedImage(null);
    setEditingId("");
  };

  const validate = () => {
    if (!formData.communityName.trim() || !formData.organizationName.trim() || !formData.role.trim() || !formData.description.trim()) {
      return "Community name, organization/platform name, role, and description are required.";
    }

    if (formData.websiteUrl.trim()) {
      try {
        const parsed = new URL(formData.websiteUrl.trim());
        if (!/^https?:$/.test(parsed.protocol)) {
          return "Please enter a valid community website URL.";
        }
      } catch (_e) {
        return "Please enter a valid community website URL.";
      }
    }

    if (formData.joinDate.trim()) {
      const parsedDate = new Date(formData.joinDate);
      if (Number.isNaN(parsedDate.getTime())) {
        return "Please enter a valid join date.";
      }
    }

    if (!editingId && !selectedImage) {
      return "Please upload a community logo/image.";
    }

    return "";
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate();

    if (validationError) {
      setStatus({ type: "error", message: validationError });
      return;
    }

    try {
      setSaving(true);
      setStatus({ type: "", message: "" });

      const payload = new FormData();
      payload.append("communityName", formData.communityName.trim());
      payload.append("organizationName", formData.organizationName.trim());
      payload.append("role", formData.role.trim());
      payload.append("description", formData.description.trim());
      payload.append("websiteUrl", formData.websiteUrl.trim());
      payload.append("joinDate", formData.joinDate.trim());

      if (selectedImage) {
        payload.append("communityLogo", selectedImage);
      }

      const endpoint = editingId ? `${BASE_URL}/api/communities/${editingId}` : `${BASE_URL}/api/communities`;
      const method = editingId ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { Authorization: `Bearer ${adminToken}` },
        body: payload,
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Failed to save community.");
      }

      setStatus({ type: "success", message: result.message || "Community saved successfully." });
      resetForm();
      await loadCommunities();
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Something went wrong." });
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (communityId) => {
    if (!window.confirm("Delete this community entry permanently?")) return;

    try {
      setDeletingId(communityId);
      const response = await fetch(`${BASE_URL}/api/communities/${communityId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to delete community.");
      }

      if (editingId === communityId) {
        resetForm();
      }

      setStatus({ type: "success", message: result.message || "Community deleted successfully." });
      await loadCommunities();
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Something went wrong." });
    } finally {
      setDeletingId("");
    }
  };

  const startEdit = (community) => {
    setEditingId(community.id);
    setFormData({
      communityName: community.communityName || "",
      organizationName: community.organizationName || "",
      role: community.role || "",
      description: community.description || "",
      websiteUrl: community.websiteUrl || "",
      joinDate: community.joinDate ? new Date(community.joinDate).toISOString().slice(0, 10) : "",
    });
    setSelectedImage(null);
    setStatus({ type: "", message: "" });
  };

  const reorder = async (communityId, direction) => {
    const currentIndex = communities.findIndex((item) => item.id === communityId);
    if (currentIndex === -1) return;

    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= communities.length) return;

    const next = communities.slice();
    [next[currentIndex], next[targetIndex]] = [next[targetIndex], next[currentIndex]];

    try {
      setCommunities(next);
      const orderedIds = next.map((item) => item.id);
      const response = await fetch(`${BASE_URL}/api/communities/reorder`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ orderedIds }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Failed to reorder communities.");
      }

      setCommunities(result.communities || next);
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Unable to reorder communities." });
      await loadCommunities();
    }
  };

  const persistOrder = async (next) => {
    const orderedIds = next.map((item) => item.id);
    const response = await fetch(`${BASE_URL}/api/communities/reorder`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ orderedIds }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Failed to reorder communities.");
    }

    return result.communities || next;
  };

  const onDragStartCard = (communityId) => {
    setDraggingId(communityId);
  };

  const onDropCard = async (targetId) => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId("");
      return;
    }

    const fromIndex = communities.findIndex((item) => item.id === draggingId);
    const toIndex = communities.findIndex((item) => item.id === targetId);

    if (fromIndex < 0 || toIndex < 0) {
      setDraggingId("");
      return;
    }

    const next = communities.slice();
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    try {
      setCommunities(next);
      const synced = await persistOrder(next);
      setCommunities(synced);
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Unable to reorder communities." });
      await loadCommunities();
    } finally {
      setDraggingId("");
    }
  };

  return (
    <section id="communities" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle
          eyebrow="Communities"
          title="Communities"
          subtitle="Community memberships, volunteering, ambassador programs, and leadership roles managed dynamically."
        />

        <div className={`grid gap-6 ${canManage ? "xl:grid-cols-[1.05fr_0.95fr]" : ""}`}>
          {canManage ? (
            <motion.div
              className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
                    <FaUsers /> Community Management
                  </p>
                  <h3 className="mt-3 text-2xl font-bold text-[var(--text)]">
                    {editingId ? "Edit community entry" : "Add community entry"}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--text-soft)]">
                    Add and manage communities dynamically. New entries appear automatically on the public website.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadCommunities}
                  className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                >
                  <FaSyncAlt className="mr-2" /> Refresh
                </button>
              </div>

              <form onSubmit={onSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="communityName">
                    Community Name
                  </label>
                  <input
                    id="communityName"
                    name="communityName"
                    value={formData.communityName}
                    onChange={onChange}
                    placeholder="Google Developer Groups"
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="organizationName">
                    Organization / Platform Name
                  </label>
                  <input
                    id="organizationName"
                    name="organizationName"
                    value={formData.organizationName}
                    onChange={onChange}
                    placeholder="Google"
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="role">
                    Community Role
                  </label>
                  <input
                    id="role"
                    name="role"
                    value={formData.role}
                    onChange={onChange}
                    placeholder="Member / Volunteer / Ambassador / Organizer"
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="description">
                    Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    rows="4"
                    value={formData.description}
                    onChange={onChange}
                    placeholder="Describe your involvement and impact in this community."
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="websiteUrl">
                      Community Website URL <span className="text-[var(--text-soft)]">(optional)</span>
                    </label>
                    <input
                      id="websiteUrl"
                      name="websiteUrl"
                      value={formData.websiteUrl}
                      onChange={onChange}
                      placeholder="https://community.example.com"
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="joinDate">
                      Join Date <span className="text-[var(--text-soft)]">(optional)</span>
                    </label>
                    <input
                      id="joinDate"
                      name="joinDate"
                      type="date"
                      value={formData.joinDate}
                      onChange={onChange}
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                <label className="block rounded-3xl border border-dashed border-white/20 bg-white/6 p-5 transition hover:border-[var(--accent)]/40">
                  <span className="mb-2 block text-sm font-semibold text-[var(--text)]">Community Logo / Image</span>
                  <span className="block text-sm text-[var(--text-soft)]">Accepted: JPG, JPEG, PNG, WEBP. Max size: 8MB.</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={onImageChange}
                    className="mt-4 w-full cursor-pointer rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-sm text-[var(--text)] file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-[var(--accent)] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
                  />
                </label>

                <div className="rounded-3xl border border-white/10 bg-black/5 p-4 text-sm text-[var(--text-soft)]">
                  <p className="font-semibold text-[var(--text)]">Selected image</p>
                  <p className="mt-1 break-all">{selectedImage ? selectedImage.name : "No image selected."}</p>
                  {previewImageUrl ? (
                    <img src={previewImageUrl} alt="Community logo preview" className="mt-3 h-20 w-20 rounded-xl object-cover" />
                  ) : null}
                </div>

                {status.message ? (
                  <p className={`rounded-2xl px-4 py-3 text-sm ${status.type === "success" ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}>
                    {status.message}
                  </p>
                ) : null}

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(20,184,166,0.22)] transition hover:scale-[1.01] hover:shadow-[0_20px_50px_rgba(20,184,166,0.3)] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <FaSave />
                    {saving ? "Saving..." : editingId ? "Update Community" : "Add Community"}
                  </button>

                  {editingId ? (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="inline-flex items-center justify-center rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                    >
                      Cancel Edit
                    </button>
                  ) : null}
                </div>
              </form>
            </motion.div>
          ) : null}

          <motion.div
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-2xl font-bold text-[var(--text)]">Community highlights</h3>
                <p className="mt-2 text-sm text-[var(--text-soft)]">Dynamic entries with logos, roles, descriptions, and external links.</p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs font-semibold text-[var(--text-soft)]">
                {communities.length} item{communities.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {loading ? (
                <div className="sm:col-span-2 rounded-3xl border border-dashed border-white/20 px-5 py-12 text-center text-sm text-[var(--text-soft)]">
                  Loading communities...
                </div>
              ) : communities.length ? (
                communities.map((community, index) => (
                  <article
                    key={community.id}
                    onDragOver={(event) => {
                      if (!canManage) return;
                      event.preventDefault();
                    }}
                    onDrop={() => {
                      if (!canManage) return;
                      onDropCard(community.id);
                    }}
                    onDragEnd={() => setDraggingId("")}
                    className={`rounded-3xl border border-white/10 bg-white/6 p-4 ${draggingId === community.id ? "opacity-70" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={`${BASE_URL}${community.logoUrl}`}
                        alt={`${community.communityName} logo`}
                        className="h-14 w-14 rounded-2xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="truncate text-lg font-bold text-[var(--text)]">{community.communityName}</h4>
                        <p className="text-sm text-[var(--text-soft)]">{community.organizationName}</p>
                        <p className="mt-1 inline-flex rounded-full bg-[var(--accent)]/10 px-2 py-1 text-xs font-semibold text-[var(--accent)]">
                          {community.role}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-soft)]">{community.description}</p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[var(--text-soft)]">{community.joinDate ? `Joined ${formatDate(community.joinDate)}` : "Join date not provided"}</p>

                      {community.websiteUrl ? (
                        <a
                          href={community.websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/25 px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/55 hover:text-[var(--accent)]"
                        >
                          <FaExternalLinkAlt /> View Community
                        </a>
                      ) : null}
                    </div>

                    {canManage ? (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                        <span className="inline-flex items-center rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-[var(--text-soft)]">
                          Drag handle to reorder
                        </span>

                        <button
                          type="button"
                          draggable
                          onDragStart={() => onDragStartCard(community.id)}
                          className="inline-flex cursor-grab items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition active:cursor-grabbing"
                          title="Drag to reorder"
                        >
                          <FaGripLines /> Reorder
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(community)}
                          className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                        >
                          <FaEdit /> Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => onDelete(community.id)}
                          disabled={deletingId === community.id}
                          className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:border-rose-300 disabled:opacity-60"
                        >
                          <FaTrash /> {deletingId === community.id ? "Deleting..." : "Delete"}
                        </button>

                        <button
                          type="button"
                          onClick={() => reorder(community.id, "up")}
                          disabled={index === 0}
                          className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition disabled:opacity-40"
                        >
                          <FaArrowUp /> Up
                        </button>

                        <button
                          type="button"
                          onClick={() => reorder(community.id, "down")}
                          disabled={index === communities.length - 1}
                          className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition disabled:opacity-40"
                        >
                          <FaArrowDown /> Down
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))
              ) : (
                <div className="sm:col-span-2 rounded-3xl border border-dashed border-white/20 px-5 py-12 text-center text-sm text-[var(--text-soft)]">
                  No communities added yet.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export default Communities;
