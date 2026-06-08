import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FaCertificate, FaCloudUploadAlt, FaEdit, FaExternalLinkAlt, FaFileAlt, FaImage, FaSave, FaSyncAlt, FaTrash, FaEye } from "react-icons/fa";
import SectionTitle from "./SectionTitle";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

const initialFormState = {
  title: "",
  organization: "",
  certificateUrl: "",
};

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

const formatSize = (value) => {
  if (!value) {
    return "0 KB";
  }

  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const getFileIcon = (fileType) => {
  if (fileType === "application/pdf") {
    return <FaFileAlt />;
  }

  return <FaImage />;
};

const isAllowedFile = (file) => {
  if (!file) {
    return false;
  }

  const validExtension = /\.(pdf|jpg|jpeg|png)$/i.test(file.name);
  return ACCEPTED_FILE_TYPES.has(file.type) || validExtension;
};

function Certifications({ adminMode = false, adminToken = "" }) {
  const [certifications, setCertifications] = useState([]);
  const [formData, setFormData] = useState(initialFormState);
  const [selectedFile, setSelectedFile] = useState(null);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [status, setStatus] = useState({ type: "", message: "" });

  const loadCertifications = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BASE_URL}/api/certifications`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load certifications.");
      }

      setCertifications(result.certifications || []);
    } catch (error) {
      setCertifications([]);
      setStatus({ type: "error", message: error.message || "Unable to load certifications." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertifications();
  }, []);

  const onChange = (event) => {
    setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const onFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!isAllowedFile(file)) {
      setSelectedFile(null);
      setStatus({ type: "error", message: "Only PDF, JPG, JPEG, and PNG files are allowed." });
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setStatus({ type: "error", message: "File size must be 10MB or less." });
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  const resetForm = () => {
    setFormData(initialFormState);
    setSelectedFile(null);
    setEditingId("");
  };

  const startEdit = (certification) => {
    setEditingId(certification.id);
    setFormData({
      title: certification.title,
      organization: certification.organization,
      certificateUrl: certification.certificateUrl || "",
    });
    setSelectedFile(null);
    setStatus({ type: "", message: "" });
  };

  const validate = () => {
    if (!formData.title.trim() || !formData.organization.trim()) {
      return "Certification title and issuing organization are required.";
    }

    if (formData.certificateUrl.trim()) {
      try {
        const url = new URL(formData.certificateUrl.trim());
        if (!/^https?:$/.test(url.protocol)) {
          return "Please enter a valid certificate URL.";
        }
      } catch (_error) {
        return "Please enter a valid certificate URL.";
      }
    }

    if (!editingId && !selectedFile) {
      return "Please upload a certificate file.";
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

      const formDataPayload = new FormData();
      formDataPayload.append("title", formData.title.trim());
      formDataPayload.append("organization", formData.organization.trim());
      formDataPayload.append("certificateUrl", formData.certificateUrl.trim());

      if (selectedFile) {
        formDataPayload.append("certificateFile", selectedFile);
      }

      const endpoint = editingId ? `${BASE_URL}/api/certifications/${editingId}` : `${BASE_URL}/api/certifications`;
      const method = editingId ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
        body: formDataPayload,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to save certification.");
      }

      setStatus({ type: "success", message: result.message || "Certification saved successfully." });
      resetForm();
      await loadCertifications();
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Something went wrong." });
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (certificationId) => {
    const confirmDelete = window.confirm("Delete this certification permanently?");

    if (!confirmDelete) {
      return;
    }

    try {
      setDeletingId(certificationId);
      const response = await fetch(`${BASE_URL}/api/certifications/${certificationId}`, {
        method: "DELETE",
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to delete certification.");
      }

      setStatus({ type: "success", message: result.message || "Certification deleted successfully." });
      if (editingId === certificationId) {
        resetForm();
      }
      await loadCertifications();
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Something went wrong." });
    } finally {
      setDeletingId("");
    }
  };

  return (
    <section id="certifications" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle
          eyebrow="Certifications"
          title="Certifications"
          subtitle="Browse the latest published certificates and open their files or reference links."
        />

        <div className={`grid gap-6 ${adminMode ? "xl:grid-cols-[1.05fr_0.95fr]" : ""}`}>
          {adminMode ? (
          <motion.div
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
                  <FaCertificate /> Certification Management
                </p>
                <h3 className="mt-3 text-2xl font-bold text-[var(--text)]">
                  {editingId ? "Edit certification" : "Add certification"}
                </h3>
                <p className="mt-2 max-w-2xl text-sm text-[var(--text-soft)]">
                  Upload PDF, JPG, JPEG, or PNG certificate files and keep the latest certifications visible first.
                </p>
              </div>

              <button
                type="button"
                onClick={loadCertifications}
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
              >
                <FaSyncAlt className="mr-2" /> Refresh
              </button>
            </div>

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="certTitle">
                  Certification Title
                </label>
                <input
                  id="certTitle"
                  name="title"
                  value={formData.title}
                  onChange={onChange}
                  placeholder="Google Data Analytics Certificate"
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="certOrg">
                  Issuing Organization
                </label>
                <input
                  id="certOrg"
                  name="organization"
                  value={formData.organization}
                  onChange={onChange}
                  placeholder="Google, Coursera, Microsoft, etc."
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="certUrl">
                  Certificate URL <span className="text-[var(--text-soft)]">(optional)</span>
                </label>
                <input
                  id="certUrl"
                  name="certificateUrl"
                  value={formData.certificateUrl}
                  onChange={onChange}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                />
              </div>

              <label className="block rounded-3xl border border-dashed border-white/20 bg-white/6 p-5 transition hover:border-[var(--accent)]/40">
                <span className="mb-2 block text-sm font-semibold text-[var(--text)]">Certificate File Upload</span>
                <span className="block text-sm text-[var(--text-soft)]">Accepted: PDF, JPG, JPEG, PNG. Max size: 10MB.</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={onFileChange}
                  className="mt-4 w-full cursor-pointer rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-sm text-[var(--text)] file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-[var(--accent)] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
                />
              </label>

              <div className="rounded-3xl border border-white/10 bg-black/5 p-4 text-sm text-[var(--text-soft)]">
                <p className="font-semibold text-[var(--text)]">Selected file</p>
                <p className="mt-1 break-all">{selectedFile ? selectedFile.name : "No file selected yet."}</p>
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
                  {saving ? "Saving..." : editingId ? "Update Certification" : "Add Certification"}
                </button>

                {editingId ? (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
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
                <h3 className="text-2xl font-bold text-[var(--text)]">Saved certifications</h3>
                <p className="mt-2 text-sm text-[var(--text-soft)]">Newest certifications appear first.</p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs font-semibold text-[var(--text-soft)]">
                {certifications.length} item{certifications.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="mt-6 space-y-3">
              {loading ? (
                <div className="rounded-3xl border border-dashed border-white/20 px-5 py-12 text-center text-sm text-[var(--text-soft)]">
                  Loading certifications...
                </div>
              ) : certifications.length ? (
                certifications.map((certification) => (
                  <div key={certification.id} className="rounded-3xl border border-white/10 bg-white/6 p-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex gap-3">
                        <div className="mt-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]">
                          {getFileIcon(certification.fileType)}
                        </div>
                        <div>
                          <h4 className="break-all text-lg font-bold text-[var(--text)]">{certification.title}</h4>
                          <p className="mt-1 text-sm text-[var(--text-soft)]">{certification.organization}</p>
                          <p className="mt-1 text-xs text-[var(--text-soft)]">
                            Uploaded {formatDate(certification.uploadedAt)} · {formatSize(certification.fileSize)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`${BASE_URL}${certification.viewUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/25 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/55 hover:text-[var(--accent)]"
                        >
                          <FaEye /> View Certificate
                        </a>
                        {certification.certificateUrl ? (
                          <a
                            href={certification.certificateUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                          >
                            <FaExternalLinkAlt /> Open URL
                          </a>
                        ) : null}
                        {adminMode ? (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(certification)}
                              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                            >
                              <FaEdit /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(certification.id)}
                              disabled={deletingId === certification.id}
                              className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/10 disabled:opacity-70"
                            >
                              <FaTrash /> {deletingId === certification.id ? "Deleting..." : "Delete"}
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-3xl border border-dashed border-white/20 px-5 py-12 text-center text-sm text-[var(--text-soft)]">
                  No certifications have been added yet.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export default Certifications;