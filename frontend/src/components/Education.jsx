import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FaGraduationCap, FaCalendarAlt } from 'react-icons/fa';
import SectionTitle from './SectionTitle';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000';

function Education() {
  const [education, setEducation] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadEducation = async () => {
      try {
        setLoading(true);
        const response = await fetch(`${BASE_URL}/api/education`);

        if (!response.ok) {
          throw new Error('Failed to load education');
        }

        const data = await response.json();
        setEducation(data || []);
      } catch (err) {
        console.error('Error loading education:', err);
        setError('Unable to load education records');
      } finally {
        setLoading(false);
      }
    };

    loadEducation();
  }, []);

  if (loading) {
    return (
      <section id="education" className="px-4 py-20 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center text-gray-600 dark:text-gray-400">Loading education...</div>
        </div>
      </section>
    );
  }

  if (error || !education || education.length === 0) {
    return null;
  }

  return (
    <section id="education" className="px-4 py-20 md:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionTitle
          eyebrow="Education"
          title="Academic Journey"
          subtitle="My educational background and qualifications"
        />

        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-1 bg-gradient-to-b from-blue-500 via-purple-500 to-pink-500 md:left-1/2 md:-translate-x-1/2" />

          {/* Education entries */}
          <div className="space-y-8 md:space-y-12">
            {education.map((edu, index) => (
              <motion.div
                key={edu.id}
                initial={{ opacity: 0, x: index % 2 === 0 ? -50 : 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true, margin: '-100px' }}
                className={`relative pl-20 md:pl-0 ${index % 2 === 0 ? 'md:pr-[52%]' : 'md:ml-[52%]'}`}
              >
                {/* Timeline dot */}
                <div className="absolute left-0 top-6 h-9 w-9 rounded-full bg-white dark:bg-slate-900 border-4 border-blue-500 dark:border-blue-400 md:left-1/2 md:-translate-x-1/2 flex items-center justify-center">
                  <FaGraduationCap className="text-blue-500 dark:text-blue-400 text-sm" />
                </div>

                {/* Card */}
                <motion.div
                  className="rounded-lg bg-white dark:bg-slate-800 p-6 shadow-lg hover:shadow-xl transition-shadow border border-gray-200 dark:border-slate-700"
                  whileHover={{ y: -5 }}
                >
                  {/* Header with logo if available */}
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                        {edu.degree}
                      </h3>
                      <p className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-2">
                        {edu.collegeName}
                      </p>
                    </div>

                    {/* Logo if available */}
                    {edu.logoUrl && (
                      <div className="flex-shrink-0">
                        <img
                          src={edu.logoUrl}
                          alt={edu.collegeName}
                          className="h-16 w-16 object-contain rounded"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Branch/Stream */}
                  {edu.branch && (
                    <div className="mb-3 inline-block px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium">
                      {edu.branch}
                    </div>
                  )}

                  {/* Years */}
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 mb-4">
                    <FaCalendarAlt className="text-gray-500 dark:text-gray-400" />
                    <span>
                      {edu.startYear} - {edu.endYear}
                    </span>
                  </div>


                </motion.div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default Education;
