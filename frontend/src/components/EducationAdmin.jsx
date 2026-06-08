import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaGraduationCap,
  FaPlus,
  FaEdit,
  FaTrash,
  FaImage,
  FaTimes,
  FaSave,
  FaChevronUp,
  FaChevronDown,
  FaArrowsAltV,
} from 'react-icons/fa';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000';
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const initialFormState = {
  collegeName: '',
  degree: '',
  branch: '',
  startYear: new Date().getFullYear() - 4,
  endYear: new Date().getFullYear(),
};

function EducationAdmin({ adminToken = '' }) {
  const [education, setEducation] = useState([]);
  const [formData, setFormData] = useState(initialFormState);
  const [selectedFile, setSelectedFile] = useState(null);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  const [draggingId, setDraggingId] = useState(null);
  const [expandedId, setExpandedId] = useState('');
  const fileInputRef = useRef(null);

  const loadEducation = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BASE_URL}/api/education`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error('Failed to load education');
      }

      setEducation(result || []);
    } catch (error) {
      setEducation([]);
      setStatus({ type: 'error', message: error.message || 'Unable to load education.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEducation();
  }, []);

  const onChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'startYear' || name === 'endYear' ? parseInt(value) : value,
    }));
  };

  const onFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setSelectedFile(null);
      setStatus({ type: 'error', message: 'Only JPEG, PNG, and WebP images are allowed.' });
      event.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setStatus({ type: 'error', message: 'File size must be 5MB or less.' });
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const resetForm = () => {
    setFormData(initialFormState);
    setSelectedFile(null);
    setEditingId('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startEdit = (edu) => {
    setEditingId(edu.id);
    setFormData({
      collegeName: edu.collegeName,
      degree: edu.degree,
      branch: edu.branch,
      startYear: edu.startYear,
      endYear: edu.endYear,
    });
    setSelectedFile(null);
    setStatus({ type: '', message: '' });
    setExpandedId(edu.id);
  };

  const validate = () => {
    if (
      !formData.collegeName.trim() ||
      !formData.degree.trim() ||
      !formData.branch.trim()
    ) {
      return 'College/University Name, Degree, and Branch are required.';
    }

    if (formData.startYear > formData.endYear) {
      return 'End year must be after start year.';
    }

    return '';
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate();

    if (validationError) {
      setStatus({ type: 'error', message: validationError });
      return;
    }

    try {
      setSaving(true);
      setStatus({ type: '', message: '' });

      const formPayload = new FormData();
      formPayload.append('collegeName', formData.collegeName.trim());
      formPayload.append('degree', formData.degree.trim());
      formPayload.append('branch', formData.branch.trim());
      formPayload.append('startYear', formData.startYear);
      formPayload.append('endYear', formData.endYear);

      if (selectedFile) {
        formPayload.append('logo', selectedFile);
      }

      const endpoint = editingId ? `${BASE_URL}/api/education/${editingId}` : `${BASE_URL}/api/education`;
      const method = editingId ? 'PUT' : 'POST';

      const response = await fetch(endpoint, {
        method,
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formPayload,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to save education.');
      }

      setStatus({ type: 'success', message: 'Education saved successfully.' });
      resetForm();
      await loadEducation();
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Something went wrong.' });
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (eduId) => {
    const confirmDelete = window.confirm('Delete this education record permanently?');

    if (!confirmDelete) {
      return;
    }

    try {
      setDeletingId(eduId);
      const response = await fetch(`${BASE_URL}/api/education/${eduId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to delete education.');
      }

      setStatus({ type: 'success', message: 'Education deleted successfully.' });
      if (editingId === eduId) {
        resetForm();
      }
      await loadEducation();
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Something went wrong.' });
    } finally {
      setDeletingId('');
    }
  };

  const onMoveUp = async (eduId) => {
    const currentIndex = education.findIndex((e) => e.id === eduId);
    if (currentIndex <= 0) return;

    const reorderedIds = education.map((e) => e.id);
    [reorderedIds[currentIndex], reorderedIds[currentIndex - 1]] = [
      reorderedIds[currentIndex - 1],
      reorderedIds[currentIndex],
    ];

    try {
      const response = await fetch(`${BASE_URL}/api/education/reorder`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ orderedIds: reorderedIds }),
      });

      if (!response.ok) throw new Error('Failed to reorder');
      await loadEducation();
    } catch (error) {
      setStatus({ type: 'error', message: 'Failed to reorder education.' });
    }
  };

  const onMoveDown = async (eduId) => {
    const currentIndex = education.findIndex((e) => e.id === eduId);
    if (currentIndex >= education.length - 1) return;

    const reorderedIds = education.map((e) => e.id);
    [reorderedIds[currentIndex], reorderedIds[currentIndex + 1]] = [
      reorderedIds[currentIndex + 1],
      reorderedIds[currentIndex],
    ];

    try {
      const response = await fetch(`${BASE_URL}/api/education/reorder`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ orderedIds: reorderedIds }),
      });

      if (!response.ok) throw new Error('Failed to reorder');
      await loadEducation();
    } catch (error) {
      setStatus({ type: 'error', message: 'Failed to reorder education.' });
    }
  };

  if (loading) {
    return <div className="text-center text-gray-600 dark:text-gray-400">Loading education...</div>;
  }

  return (
    <div className="rounded-lg bg-white dark:bg-slate-800 p-6 border border-gray-200 dark:border-slate-700">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FaGraduationCap className="text-2xl text-blue-600 dark:text-blue-400" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Education Management</h2>
        </div>
        {!editingId && (
          <button
            onClick={() => {
              resetForm();
              setExpandedId('new');
            }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition"
          >
            <FaPlus /> Add Education
          </button>
        )}
      </div>

      {/* Status Message */}
      <AnimatePresence>
        {status.message && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`mb-4 p-3 rounded ${
              status.type === 'error'
                ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
            }`}
          >
            {status.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Form */}
      <AnimatePresence>
        {expandedId === 'new' || editingId ? (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={onSubmit}
            className="mb-6 space-y-4 bg-gray-50 dark:bg-slate-700/50 p-4 rounded-lg border border-gray-200 dark:border-slate-600"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* College Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  College/University Name
                </label>
                <input
                  type="text"
                  name="collegeName"
                  value={formData.collegeName}
                  onChange={onChange}
                  placeholder="e.g., IIT Delhi"
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Degree */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Degree
                </label>
                <input
                  type="text"
                  name="degree"
                  value={formData.degree}
                  onChange={onChange}
                  placeholder="e.g., Bachelor of Technology"
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Branch */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Branch/Stream
                </label>
                <input
                  type="text"
                  name="branch"
                  value={formData.branch}
                  onChange={onChange}
                  placeholder="e.g., Computer Science & Engineering"
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Start Year */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Start Year
                </label>
                <input
                  type="number"
                  name="startYear"
                  value={formData.startYear}
                  onChange={onChange}
                  min="1990"
                  max={new Date().getFullYear()}
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* End Year */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  End Year
                </label>
                <input
                  type="number"
                  name="endYear"
                  value={formData.endYear}
                  onChange={onChange}
                  min="1990"
                  max={new Date().getFullYear() + 5}
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Logo Upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Institution Logo (Optional)
              </label>
              <div className="flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={onFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 bg-gray-200 hover:bg-gray-300 dark:bg-slate-600 dark:hover:bg-slate-500 text-gray-900 dark:text-white px-4 py-2 rounded font-medium transition"
                >
                  <FaImage /> Choose Image
                </button>
                {selectedFile && (
                  <span className="text-sm text-gray-700 dark:text-gray-300">{selectedFile.name}</span>
                )}
              </div>
            </div>

            {/* Form Buttons */}
            <div className="flex gap-2 pt-4">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-6 py-2 rounded font-medium transition"
              >
                <FaSave /> {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="flex items-center gap-2 bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded font-medium transition"
              >
                <FaTimes /> Cancel
              </button>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>

      {/* Education List */}
      <div className="space-y-3">
        {education.length === 0 ? (
          <p className="text-center text-gray-600 dark:text-gray-400 py-8">
            No education records yet. Add one to get started!
          </p>
        ) : (
          education.map((edu, index) => (
            <motion.div
              key={edu.id}
              layout
              className="bg-gray-50 dark:bg-slate-700/50 p-4 rounded-lg border border-gray-200 dark:border-slate-600 hover:border-blue-400 dark:hover:border-blue-500 transition"
            >
              <div className="flex items-start justify-between gap-3">
                {/* Education info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <FaArrowsAltV className="text-gray-400 dark:text-gray-500 cursor-grab active:cursor-grabbing" />
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
                      {edu.degree}
                    </h3>
                  </div>
                  <p className="text-sm text-blue-600 dark:text-blue-400 mb-1">{edu.collegeName}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    {edu.startYear} - {edu.endYear} | {edu.branch}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  {index > 0 && (
                    <button
                      onClick={() => onMoveUp(edu.id)}
                      className="p-2 text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 transition"
                      title="Move up"
                    >
                      <FaChevronUp />
                    </button>
                  )}
                  {index < education.length - 1 && (
                    <button
                      onClick={() => onMoveDown(edu.id)}
                      className="p-2 text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 transition"
                      title="Move down"
                    >
                      <FaChevronDown />
                    </button>
                  )}
                  <button
                    onClick={() => startEdit(edu)}
                    className="p-2 text-gray-500 hover:text-green-600 dark:hover:text-green-400 transition"
                  >
                    <FaEdit />
                  </button>
                  <button
                    onClick={() => onDelete(edu.id)}
                    disabled={deletingId === edu.id}
                    className="p-2 text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 transition"
                  >
                    <FaTrash />
                  </button>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}

export default EducationAdmin;
