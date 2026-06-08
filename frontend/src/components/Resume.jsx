import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  FaClock,
  FaCloudUploadAlt,
  FaDownload,
  FaFileAlt,
  FaFilePdf,
  FaFileWord,
  FaEye,
  FaTrash,
  FaSyncAlt,
} from "react-icons/fa";
import SectionTitle from "./SectionTitle";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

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

const getFileIcon = (mimeType) => {
  if (mimeType === "application/pdf") {
    return <FaFilePdf />;
  }

  if (
    mimeType === "application/msword" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return <FaFileWord />;
  }

  return <FaFileAlt />;
};

const isAllowedFile = (file) => {
  if (!file) {
    return false;
  }

  const fileName = file.name.toLowerCase();
  const validExtension = /\.(pdf|doc|docx)$/.test(fileName);

  return ACCEPTED_FILE_TYPES.includes(file.type) || validExtension;
};

function Resume({ adminMode = false, adminToken = "" }) {
  const [latestResume, setLatestResume] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [status, setStatus] = useState({ type: "", message: "" });

  const loadResumes = async () => {
    try {
      setLoading(true);
      const [latestResponse, listResponse] = await Promise.all([
        fetch(`${BASE_URL}/api/resume/latest`),
        fetch(`${BASE_URL}/api/resume`),
      ]);

      const latestResult = await latestResponse.json();
      const listResult = await listResponse.json();

      if (!latestResponse.ok) {
        throw new Error(latestResult.message || "Failed to load the latest resume.");
      }

      if (!listResponse.ok) {
        throw new Error(listResult.message || "Failed to load resume history.");
      }

      setLatestResume(latestResult.resume);
      setResumes(listResult.resumes || []);
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Unable to load resume data." });
      setLatestResume(null);
      setResumes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResumes();
  }, []);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!isAllowedFile(file)) {
      setSelectedFile(null);
      setStatus({ type: "error", message: "Only PDF, DOC, and DOCX files are allowed." });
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
    setStatus({ type: "", message: "" });
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      setStatus({ type: "error", message: "Please choose a resume file first." });
      return;
    }

    try {
      setUploading(true);
      setStatus({ type: "", message: "" });

      const formData = new FormData();
      formData.append("resumeFile", selectedFile);

      const response = await fetch(`${BASE_URL}/api/resume/upload`, {
        method: "POST",
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to upload resume.");
      }

      setStatus({ type: "success", message: result.message || "Resume uploaded successfully." });
      setSelectedFile(null);
      event.target.reset();
      await loadResumes();
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Upload failed." });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (resumeId) => {
    const confirmDelete = window.confirm(
      "Delete this resume permanently? This cannot be undone."
    );

    if (!confirmDelete) {
      return;
    }

    try {
      setDeletingId(resumeId);
      const response = await fetch(`${BASE_URL}/api/resume/${resumeId}`, {
        method: "DELETE",
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to delete resume.");
      }

      setStatus({ type: "success", message: result.message || "Resume deleted successfully." });
      await loadResumes();
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Delete failed." });
    } finally {
      setDeletingId("");
    }
  };

  const latestDownloadUrl = latestResume ? `${BASE_URL}${latestResume.downloadUrl}` : `${BASE_URL}/api/resume/latest/download`;
  const latestViewUrl = latestResume ? `${BASE_URL}${latestResume.viewUrl || "/api/resume/latest/view"}` : `${BASE_URL}/api/resume/latest/view`;

  return (
    <section id="resume" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle
          eyebrow="Resume"
          title="Resume"
          subtitle="Download the latest published CV or view it in the browser."
        />

        <div className={`grid gap-6 ${adminMode ? "lg:grid-cols-[1.15fr_0.95fr]" : ""}`}>
          <motion.div
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.18)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex flex-col gap-4 border-b border-white/10 pb-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
                  <FaClock /> Latest Resume
                </p>
                <h3 className="mt-3 text-2xl font-bold text-[var(--text)]">Current uploaded file</h3>
                <p className="mt-2 max-w-xl text-sm text-[var(--text-soft)]">
                  The latest published resume is available below.
                </p>
              </div>

              <a
                href={latestResume ? latestDownloadUrl : undefined}
                aria-disabled={!latestResume}
                className={`inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition ${latestResume ? "hover:scale-[1.02]" : "pointer-events-none opacity-60"}`}
                download
              >
                <FaDownload /> Download Resume
              </a>
              <a
                href={latestResume ? latestViewUrl : undefined}
                target="_blank"
                rel="noreferrer"
                aria-disabled={!latestResume}
                className={`inline-flex items-center justify-center gap-2 rounded-full border border-[var(--accent)]/25 bg-white/6 px-5 py-3 text-sm font-semibold text-[var(--text)] transition ${latestResume ? "hover:border-[var(--accent)]/55 hover:text-[var(--accent)]" : "pointer-events-none opacity-60"}`}
              >
                <FaEye /> View Resume
              </a>
            </div>

            {loading ? (
              <div className="mt-6 rounded-3xl border border-dashed border-white/20 px-6 py-14 text-center text-sm text-[var(--text-soft)]">
                Loading resume details...
              </div>
            ) : latestResume ? (
              <div className="mt-6 grid gap-4 md:grid-cols-[1.3fr_0.7fr]">
                <div className="rounded-3xl border border-white/15 bg-white/8 p-5">
                  <div className="flex items-start gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-2xl text-[var(--accent)]">
                      {getFileIcon(latestResume.mimeType)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--text-soft)]">
                        Active file
                      </p>
                      <h4 className="mt-1 break-all text-xl font-bold text-[var(--text)]">
                        {latestResume.originalName}
                      </h4>
                      <p className="mt-2 text-sm text-[var(--text-soft)]">
                        Uploaded on {formatDate(latestResume.uploadedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-black/5 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-soft)]">File type</p>
                      <p className="mt-1 text-sm font-semibold text-[var(--text)]">{latestResume.mimeType}</p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-black/5 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-soft)]">Size</p>
                      <p className="mt-1 text-sm font-semibold text-[var(--text)]">{formatSize(latestResume.size)}</p>
                    </div>
                  </div>
                </div>

                {adminMode ? (
                  <div className="rounded-3xl border border-dashed border-[var(--accent)]/30 bg-[var(--accent)]/8 p-5">
                    <p className="text-sm font-semibold text-[var(--text)]">System status</p>
                    <ul className="mt-3 space-y-2 text-sm text-[var(--text-soft)]">
                      <li>Latest file is active.</li>
                      <li>Older uploads stay archived.</li>
                      <li>Backend storage is dynamic.</li>
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-6 rounded-3xl border border-dashed border-white/20 px-6 py-14 text-center text-sm text-[var(--text-soft)]">
                No resume has been uploaded yet.
              </div>
            )}
          </motion.div>

          {adminMode ? (
          <motion.div
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="mt-3 text-2xl font-bold text-[var(--text)]">Manage resume versions</h3>
                <p className="mt-2 max-w-xl text-sm text-[var(--text-soft)]">
                  Upload a new file from your laptop. The newest upload becomes the default download.
                </p>
              </div>

              <button
                type="button"
                onClick={loadResumes}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/8 text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                aria-label="Refresh resume data"
              >
                <FaSyncAlt />
              </button>
            </div>

            <form onSubmit={handleUpload} className="mt-6 space-y-4">
              <label className="block rounded-3xl border border-dashed border-white/20 bg-white/6 p-5 transition hover:border-[var(--accent)]/40">
                <span className="mb-2 block text-sm font-semibold text-[var(--text)]">Choose file</span>
                <span className="block text-sm text-[var(--text-soft)]">
                  Accepted: PDF, DOC, DOCX. Max size: 10MB.
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleFileChange}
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

              <button
                type="submit"
                disabled={uploading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(20,184,166,0.22)] transition hover:scale-[1.01] hover:shadow-[0_20px_50px_rgba(20,184,166,0.3)] disabled:cursor-not-allowed disabled:opacity-70"
              >
                <FaCloudUploadAlt />
                {uploading ? "Uploading..." : "Upload new resume"}
              </button>
            </form>

            <div className="mt-8 border-t border-white/10 pt-6">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-lg font-bold text-[var(--text)]">Resume library</h4>
                <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs font-semibold text-[var(--text-soft)]">
                  {resumes.length} file{resumes.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {resumes.length ? (
                  resumes.map((resume) => (
                    <div
                      key={resume.id}
                      className="rounded-3xl border border-white/10 bg-white/6 p-4"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex gap-3">
                          <div className="mt-1 flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]">
                            {getFileIcon(resume.mimeType)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="break-all font-semibold text-[var(--text)]">{resume.originalName}</p>
                              {resume.isLatest ? (
                                <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">
                                  Latest
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs text-[var(--text-soft)]">
                              Uploaded {formatDate(resume.uploadedAt)} · {formatSize(resume.size)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`${BASE_URL}${resume.downloadUrl}`}
                            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                            download
                          >
                            <FaDownload /> Download
                          </a>
                          <a
                            href={`${BASE_URL}${resume.viewUrl || `/api/resume/${resume.id}/view`}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/25 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/55 hover:text-[var(--accent)]"
                          >
                            <FaEye /> View
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDelete(resume.id)}
                            disabled={deletingId === resume.id}
                            className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/10 disabled:opacity-70"
                          >
                            <FaTrash /> {deletingId === resume.id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-3xl border border-dashed border-white/20 px-5 py-10 text-center text-sm text-[var(--text-soft)]">
                    Upload a resume to begin building the archive.
                  </div>
                )}
              </div>
            </div>
          </motion.div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default Resume;
