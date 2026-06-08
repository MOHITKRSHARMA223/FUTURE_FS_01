import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FaEnvelope, FaGithub, FaLinkedin, FaPhoneAlt, FaSave, FaInstagram } from "react-icons/fa";
import SectionTitle from "./SectionTitle";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

const initialMessageState = { name: "", email: "", message: "" };
const initialContactInfoState = {
  linkedinUrl: "",
  githubUrl: "",
  instagramUrl: "",
  email: "",
  phoneNumber: "",
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[+]?[-()\d\s.]{7,20}$/;

const normalizeInstagramProfileUrl = (value) => {
  if (!value || !value.trim()) return "";

  try {
    const u = new URL(value.trim());
    const host = u.hostname.toLowerCase();
    if (!host.includes("instagram.com")) return null;

    const segments = (u.pathname || "/").split("/").filter(Boolean);
    if (segments.length < 1) return null;

    const username = segments[0];
    if (!/^[A-Za-z0-9._]{1,30}$/.test(username)) return null;

    const reservedRoots = new Set([
      "p",
      "reel",
      "reels",
      "explore",
      "stories",
      "accounts",
      "directory",
      "tv",
      "about",
      "developer",
      "legal",
      "privacy",
    ]);

    if (reservedRoots.has(username.toLowerCase())) return null;

    return `https://www.instagram.com/${username}/`;
  } catch (_e) {
    return null;
  }
};

const formatUrl = (value) => {
  if (!value) {
    return "Not set";
  }

  try {
    const parsedUrl = new URL(value);
    return `${parsedUrl.hostname}${parsedUrl.pathname}`.replace(/\/$/, "");
  } catch (_error) {
    return value;
  }
};

function Contact({ adminMode = false, adminToken = "" }) {
  const [formData, setFormData] = useState(initialMessageState);
  const [contactInfo, setContactInfo] = useState(null);
  const [contactForm, setContactForm] = useState(initialContactInfoState);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [infoStatus, setInfoStatus] = useState({ type: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [loadingInfo, setLoadingInfo] = useState(true);

  const loadContactInfo = async () => {
    try {
      setLoadingInfo(true);
      const response = await fetch(`${BASE_URL}/api/contact-info`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load contact information.");
      }

      const latestContactInfo = result.contactInfo || null;
      setContactInfo(latestContactInfo);
      setContactForm({
        linkedinUrl: latestContactInfo?.linkedinUrl || "",
        githubUrl: latestContactInfo?.githubUrl || "",
        instagramUrl: latestContactInfo?.instagramUrl || "",
        email: latestContactInfo?.email || "",
        phoneNumber: latestContactInfo?.phoneNumber || "",
      });
      setInfoStatus({ type: "", message: "" });
    } catch (error) {
      setContactInfo(null);
      setContactForm(initialContactInfoState);
      setInfoStatus({ type: "error", message: error.message || "Unable to load contact information." });
    } finally {
      setLoadingInfo(false);
    }
  };

  useEffect(() => {
    loadContactInfo();
  }, []);

  const onMessageChange = (event) => {
    setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const onContactChange = (event) => {
    setContactForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const validateMessage = () => {
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      return "All fields are required.";
    }

    if (!emailRegex.test(formData.email)) {
      return "Please enter a valid email address.";
    }

    if (formData.message.trim().length < 10) {
      return "Message must be at least 10 characters long.";
    }

    return "";
  };

  const validateContactInfo = () => {
    if (!contactForm.linkedinUrl.trim() || !contactForm.githubUrl.trim() || !contactForm.email.trim() || !contactForm.phoneNumber.trim()) {
      return "LinkedIn, GitHub, email, and phone number are required.";
    }

    try {
      const linkedinUrl = new URL(contactForm.linkedinUrl);
      if (!/^https?:$/.test(linkedinUrl.protocol)) {
        return "Please enter a valid LinkedIn URL.";
      }
    } catch (_error) {
      return "Please enter a valid LinkedIn URL.";
    }

    try {
      const githubUrl = new URL(contactForm.githubUrl);
      if (!/^https?:$/.test(githubUrl.protocol)) {
        return "Please enter a valid GitHub URL.";
      }
    } catch (_error) {
      return "Please enter a valid GitHub URL.";
    }

    if (!emailRegex.test(contactForm.email)) {
      return "Please enter a valid email address.";
    }

    if (!phoneRegex.test(contactForm.phoneNumber) || contactForm.phoneNumber.replace(/\D/g, "").length < 7) {
      return "Please enter a valid phone number.";
    }

    if (contactForm.instagramUrl && contactForm.instagramUrl.trim() !== "") {
      if (!normalizeInstagramProfileUrl(contactForm.instagramUrl)) {
        return "Please enter a valid Instagram profile URL.";
      }
    }

    return "";
  };

  const onMessageSubmit = async (event) => {
    event.preventDefault();
    const validationError = validateMessage();

    if (validationError) {
      setStatus({ type: "error", message: validationError });
      return;
    }

    try {
      setSubmitting(true);
      setStatus({ type: "", message: "" });

      const response = await fetch(`${BASE_URL}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Failed to send message.");
      }

      setStatus({ type: "success", message: "Message sent successfully. I will get back to you soon." });
      setFormData(initialMessageState);
    } catch (error) {
      setStatus({ type: "error", message: error.message || "Something went wrong." });
    } finally {
      setSubmitting(false);
    }
  };

  const onContactSubmit = async (event) => {
    event.preventDefault();
    const validationError = validateContactInfo();

    if (validationError) {
      setInfoStatus({ type: "error", message: validationError });
      return;
    }

    try {
      setSavingInfo(true);
      setInfoStatus({ type: "", message: "" });

      const response = await fetch(`${BASE_URL}/api/contact-info`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        },
        body: JSON.stringify({
          ...contactForm,
          instagramUrl: normalizeInstagramProfileUrl(contactForm.instagramUrl) || "",
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Failed to update contact information.");
      }

      setContactInfo(result.contactInfo);
      setContactForm({
        linkedinUrl: result.contactInfo.linkedinUrl,
        githubUrl: result.contactInfo.githubUrl,
        instagramUrl: result.contactInfo.instagramUrl || "",
        email: result.contactInfo.email,
        phoneNumber: result.contactInfo.phoneNumber,
      });
      setInfoStatus({ type: "success", message: result.message || "Contact information updated successfully." });
    } catch (error) {
      setInfoStatus({ type: "error", message: error.message || "Something went wrong." });
    } finally {
      setSavingInfo(false);
    }
  };

  const currentLinkedIn = contactInfo?.linkedinUrl || contactForm.linkedinUrl;
  const currentGitHub = contactInfo?.githubUrl || contactForm.githubUrl;
  const currentInstagram = contactInfo?.instagramUrl || contactForm.instagramUrl;
  const currentEmail = contactInfo?.email || contactForm.email;
  const currentPhone = contactInfo?.phoneNumber || contactForm.phoneNumber;

  return (
    <section id="contact" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle
          eyebrow="Contact"
          title="Let's Build Something Great"
          subtitle="Reach out for internships, freelance work, or full-time opportunities."
        />

        <div className="flex flex-col gap-6">
          <motion.form
            onSubmit={onMessageSubmit}
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="mb-6">
              <h3 className="text-2xl font-bold text-[var(--text)]">Send a message</h3>
              <p className="mt-2 text-sm text-[var(--text-soft)]">
                Send a message directly and the response will reach me through the portfolio contact flow.
              </p>
            </div>

            <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              name="name"
              value={formData.name}
              onChange={onMessageChange}
              className="mb-4 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
              placeholder="Your full name"
            />

            <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={onMessageChange}
              className="mb-4 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
              placeholder="you@example.com"
            />

            <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="message">
              Message
            </label>
            <textarea
              id="message"
              name="message"
              rows="5"
              value={formData.message}
              onChange={onMessageChange}
              className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
              placeholder="Tell me about your requirement"
            />

            {status.message ? (
              <p className={`mt-4 text-sm ${status.type === "success" ? "text-emerald-300" : "text-rose-300"}`}>
                {status.message}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(2,132,199,0.26)] transition hover:scale-[1.01] hover:shadow-[0_20px_50px_rgba(2,132,199,0.34)] disabled:opacity-70"
            >
              {submitting ? "Sending..." : "Send Message"}
            </button>
          </motion.form>

          <motion.div
            className="rounded-[2rem] border border-white/20 bg-[var(--surface)] p-6 shadow-[0_30px_90px_rgba(15,23,42,0.16)] backdrop-blur-lg"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-start md:justify-between">
              <div>
                <h3 className="text-2xl font-bold text-[var(--text)]">Contact information</h3>
                <p className="mt-2 text-sm text-[var(--text-soft)]">
                  These details are fetched live from the backend.
                </p>
              </div>

              {adminMode ? (
                <button
                  type="button"
                  onClick={loadContactInfo}
                  className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                >
                  Refresh
                </button>
              ) : null}
            </div>

            {loadingInfo ? (
              <div className="mt-6 rounded-3xl border border-dashed border-white/20 px-5 py-14 text-center text-sm text-[var(--text-soft)]">
                Loading contact details...
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <a
                  href={currentLinkedIn || undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="group rounded-3xl border border-white/10 bg-white/8 p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent)]/40"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0a66c2]/15 text-[#0a66c2]">
                      <FaLinkedin />
                    </span>
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-[var(--text-soft)]">LinkedIn</p>
                      <p className="mt-1 break-all text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                        {formatUrl(currentLinkedIn)}
                      </p>
                    </div>
                  </div>
                </a>

                {/* Instagram */}
                <a
                  href={currentInstagram || undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="group rounded-3xl border border-white/10 bg-white/8 p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent)]/40"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pink-500/10 text-pink-500">
                      <FaInstagram />
                    </span>
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-[var(--text-soft)]">Instagram</p>
                      <p className="mt-1 break-all text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                        {formatUrl(currentInstagram) || 'Not set'}
                      </p>
                    </div>
                  </div>
                </a>

                <a
                  href={currentGitHub || undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="group rounded-3xl border border-white/10 bg-white/8 p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent)]/40"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-black/15 text-[var(--text)]">
                      <FaGithub />
                    </span>
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-[var(--text-soft)]">GitHub</p>
                      <p className="mt-1 break-all text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                        {formatUrl(currentGitHub)}
                      </p>
                    </div>
                  </div>
                </a>

                <a
                  href={currentEmail ? `mailto:${currentEmail}` : undefined}
                  className="group rounded-3xl border border-white/10 bg-white/8 p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent)]/40"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]">
                      <FaEnvelope />
                    </span>
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-[var(--text-soft)]">Email</p>
                      <p className="mt-1 break-all text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                        {currentEmail || "Not set"}
                      </p>
                    </div>
                  </div>
                </a>

                <a
                  href={currentPhone ? `tel:${currentPhone.replace(/\s+/g, "")}` : undefined}
                  className="group rounded-3xl border border-white/10 bg-white/8 p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent)]/40"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
                      <FaPhoneAlt />
                    </span>
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-[var(--text-soft)]">Phone</p>
                      <p className="mt-1 break-all text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                        {currentPhone || "Not set"}
                      </p>
                    </div>
                  </div>
                </a>
              </div>
            )}

            {infoStatus.message ? (
              <p className={`mt-4 text-sm ${infoStatus.type === "success" ? "text-emerald-300" : "text-rose-300"}`}>
                {infoStatus.message}
              </p>
            ) : null}

            {adminMode ? (
              <div className="mt-8 border-t border-white/10 pt-6">
                <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h4 className="text-lg font-bold text-[var(--text)]">Manage contact information</h4>
                    <p className="mt-1 text-sm text-[var(--text-soft)]">
                      Update the saved LinkedIn, GitHub, email, and phone details. Changes reflect immediately.
                    </p>
                  </div>
                  {contactInfo?.updatedAt ? (
                    <p className="text-xs text-[var(--text-soft)]">Last updated: {new Date(contactInfo.updatedAt).toLocaleString()}</p>
                  ) : null}
                </div>

                <form onSubmit={onContactSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="linkedinUrl">
                      LinkedIn Profile URL
                    </label>
                    <input
                      id="linkedinUrl"
                      name="linkedinUrl"
                      value={contactForm.linkedinUrl}
                      onChange={onContactChange}
                      placeholder="https://www.linkedin.com/in/your-name"
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="githubUrl">
                      GitHub Profile URL
                    </label>
                    <input
                      id="githubUrl"
                      name="githubUrl"
                      value={contactForm.githubUrl}
                      onChange={onContactChange}
                      placeholder="https://github.com/your-username"
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="instagramUrl">
                      Instagram Profile URL
                    </label>
                    <input
                      id="instagramUrl"
                      name="instagramUrl"
                      value={contactForm.instagramUrl}
                      onChange={onContactChange}
                      placeholder="https://www.instagram.com/your_username"
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="contactEmail">
                      Email Address
                    </label>
                    <input
                      id="contactEmail"
                      name="email"
                      type="email"
                      value={contactForm.email}
                      onChange={onContactChange}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[var(--text)]" htmlFor="phoneNumber">
                      Phone Number
                    </label>
                    <input
                      id="phoneNumber"
                      name="phoneNumber"
                      type="tel"
                      value={contactForm.phoneNumber}
                      onChange={onContactChange}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)] focus:border-[var(--accent)]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={savingInfo}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(20,184,166,0.2)] transition hover:scale-[1.01] hover:shadow-[0_20px_50px_rgba(20,184,166,0.28)] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <FaSave />
                      {savingInfo ? "Saving..." : "Save Contact Information"}
                    </button>
                  </div>
                </form>
              </div>
            ) : null}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export default Contact;
