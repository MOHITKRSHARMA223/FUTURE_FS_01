import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:5000";
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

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

function Hero({ adminMode = false, adminToken = "" }) {
  const navigate = useNavigate();
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [loadingPhoto, setLoadingPhoto] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoStatus, setPhotoStatus] = useState({ type: "", message: "" });

  const profilePhotoUrl = useMemo(() => {
    if (!profilePhoto) {
      return "";
    }

    return `${BASE_URL}${profilePhoto.viewUrl}?v=${profilePhoto.uploadedAt}`;
  }, [profilePhoto]);

  const loadProfilePhoto = async () => {
    try {
      setLoadingPhoto(true);
      const response = await fetch(`${BASE_URL}/api/profile-photo`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load profile photo.");
      }

      setProfilePhoto(result.profilePhoto || null);
    } catch (error) {
      setProfilePhoto(null);
      setPhotoStatus({ type: "error", message: error.message || "Unable to load profile photo." });
    } finally {
      setLoadingPhoto(false);
    }
  };

  useEffect(() => {
    loadProfilePhoto();
  }, []);

  const scrollToContact = () => {
    const section = document.getElementById("contact");
    if (section) {
      section.scrollIntoView({ behavior: "smooth" });
    }
  };

  const onPhotoChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedPhoto(null);
      return;
    }

    const validExtension = /\.(jpg|jpeg|png|webp)$/i.test(file.name);
    if (!ACCEPTED_FILE_TYPES.has(file.type) && !validExtension) {
      setSelectedPhoto(null);
      setPhotoStatus({ type: "error", message: "Only JPG, JPEG, PNG, and WebP files are allowed." });
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedPhoto(null);
      setPhotoStatus({ type: "error", message: "File size must be 8MB or less." });
      event.target.value = "";
      return;
    }

    setSelectedPhoto(file);
    setPhotoStatus({ type: "", message: "" });
  };

  const onPhotoSubmit = async (event) => {
    event.preventDefault();

    if (!selectedPhoto) {
      setPhotoStatus({ type: "error", message: "Please choose a profile photo first." });
      return;
    }

    try {
      setUploadingPhoto(true);
      setPhotoStatus({ type: "", message: "" });

      const formData = new FormData();
      formData.append("profilePhoto", selectedPhoto);

      const response = await fetch(`${BASE_URL}/api/profile-photo`, {
        method: "POST",
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to upload profile photo.");
      }

      setProfilePhoto(result.profilePhoto);
      setSelectedPhoto(null);
      event.target.reset();
      setPhotoStatus({ type: "success", message: result.message || "Profile photo updated successfully." });
      await loadProfilePhoto();
    } catch (error) {
      setPhotoStatus({ type: "error", message: error.message || "Upload failed." });
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <section id="home" className="relative px-4 pb-16 pt-16 md:px-8 md:pt-24">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[1.5fr_1fr]">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7 }}
        >
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.22em] text-[var(--accent)]">Welcome to my portfolio</p>
          <h1 className="text-4xl font-black leading-tight text-[var(--text)] md:text-6xl">
            Mohit Kumar Sharma
          </h1>
          <h2 className="mt-3 text-xl font-semibold text-[var(--accent-2)] md:text-2xl">
            Full Stack Web Developer | BTech Student
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-soft)] md:text-lg">
            I build robust and user-focused web applications with clean architecture, modern interfaces, and performance-first development practices.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate("/projects")}
              className="rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:scale-[1.03]"
            >
              View Projects
            </button>
            <a
              href="/Mohit-Kumar-Sharma-Resume.pdf"
              download
              className="rounded-full border border-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-white"
            >
              Download Resume
            </a>
            <button
              type="button"
              onClick={scrollToContact}
              className="rounded-full border border-white/35 bg-white/10 px-5 py-3 text-sm font-semibold text-[var(--text)] backdrop-blur-md transition hover:scale-[1.03]"
            >
              Contact Me
            </button>
          </div>
        </motion.div>

        <motion.div
          className="mx-auto"
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
        >
          <div className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-5 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg">
            <div className="relative overflow-hidden rounded-[1.75rem] border border-white/25 bg-white/10">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(14,165,233,0.28),transparent_58%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_80%,rgba(20,184,166,0.3),transparent_55%)]" />
              <div className="relative flex min-h-[18rem] items-center justify-center p-5 md:min-h-[20rem]">
                {loadingPhoto ? (
                  <div className="h-40 w-40 animate-pulse rounded-full border border-white/35 bg-white/20" />
                ) : profilePhotoUrl ? (
                  <img
                    src={profilePhotoUrl}
                    alt="Profile photo"
                    className="h-56 w-56 rounded-full border border-white/40 object-cover shadow-[0_20px_60px_rgba(0,0,0,0.25)] md:h-64 md:w-64"
                  />
                ) : (
                  <div className="flex h-40 w-40 items-center justify-center rounded-full border border-white/35 bg-white/20 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--text-soft)]">
                    Profile Photo
                  </div>
                )}
              </div>
              {adminMode ? (
                <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--text-soft)]">
                  {profilePhoto ? `${profilePhoto.fileName} · ${formatDate(profilePhoto.uploadedAt)}` : "Profile photo"}
                </p>
              ) : null}
            </div>

            {adminMode ? (
              <form onSubmit={onPhotoSubmit} className="mt-4 space-y-3">
                <label className="block rounded-3xl border border-dashed border-white/20 bg-white/6 p-4 transition hover:border-[var(--accent)]/40">
                  <span className="block text-sm font-semibold text-[var(--text)]">Profile Photo Management</span>
                  <span className="mt-1 block text-sm text-[var(--text-soft)]">Accepted: JPG, JPEG, PNG, WebP. Max size: 8MB.</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={onPhotoChange}
                    className="mt-4 w-full cursor-pointer rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-sm text-[var(--text)] file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-[var(--accent)] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
                  />
                </label>

                <div className="rounded-3xl border border-white/10 bg-black/5 p-4 text-sm text-[var(--text-soft)]">
                  <p className="font-semibold text-[var(--text)]">Selected photo</p>
                  <p className="mt-1 break-all">{selectedPhoto ? selectedPhoto.name : "No photo selected yet."}</p>
                  {profilePhoto ? (
                    <p className="mt-2 text-xs">Latest update: {formatDate(profilePhoto.uploadedAt)} · {formatSize(profilePhoto.fileSize)}</p>
                  ) : null}
                </div>

                {photoStatus.message ? (
                  <p className={`rounded-2xl px-4 py-3 text-sm ${photoStatus.type === "success" ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}>
                    {photoStatus.message}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={uploadingPhoto}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(20,184,166,0.22)] transition hover:scale-[1.01] hover:shadow-[0_20px_50px_rgba(20,184,166,0.3)] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <span className="inline-block h-4 w-4 rounded-full bg-white/90" />
                  {uploadingPhoto ? "Uploading..." : profilePhoto ? "Replace Profile Photo" : "Upload Profile Photo"}
                </button>
              </form>
            ) : null}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default Hero;
