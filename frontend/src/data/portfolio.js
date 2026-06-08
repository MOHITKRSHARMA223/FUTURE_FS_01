export const skills = [
  { name: "HTML", level: 95, group: "Frontend" },
  { name: "CSS", level: 92, group: "Frontend" },
  { name: "JavaScript", level: 90, group: "Frontend" },
  { name: "React.js", level: 88, group: "Frontend" },
  { name: "Node.js", level: 86, group: "Backend" },
  { name: "Express.js", level: 84, group: "Backend" },
  { name: "MongoDB", level: 82, group: "Database" },
  { name: "MySQL", level: 80, group: "Database" },
  { name: "C", level: 78, group: "Programming" },
  { name: "C++", level: 81, group: "Programming" },
  { name: "Git", level: 87, group: "Tools" },
  { name: "GitHub", level: 88, group: "Tools" },
];

export const skillsTree = {
  name: "Skills",
  children: [
    {
      name: "Frontend",
      children: [{ name: "HTML" }, { name: "CSS" }, { name: "React" }],
    },
    {
      name: "Programming",
      children: [{ name: "Java" }, { name: "Python" }, { name: "C++" }],
    },
    {
      name: "Database",
      children: [{ name: "SQL" }],
    },
  ],
};

export const projects = [
  {
    id: 1,
    title: "Personal Portfolio Website",
    description:
      "A modern personal brand website with polished UI interactions, SEO-focused structure, and responsive performance.",
    technologies: ["React", "Tailwind", "Framer Motion", "Vite"],
    category: "Frontend",
    github: "https://github.com/your-username/personal-portfolio",
    demo: "https://your-portfolio-demo.vercel.app",
  },
  {
    id: 2,
    title: "Student Management System",
    description:
      "A full-stack dashboard to manage student records, attendance, and academic performance with secure authentication.",
    technologies: ["Node.js", "Express", "MongoDB", "React"],
    category: "Full Stack",
    github: "https://github.com/your-username/student-management-system",
    demo: "https://student-management-demo.vercel.app",
  },
  {
    id: 3,
    title: "Data Structures & Algorithms Collection",
    description:
      "A repository of optimized DSA problems in C/C++ and JavaScript with explanations and complexity analysis.",
    technologies: ["C", "C++", "JavaScript", "GitHub"],
    category: "Programming",
    github: "https://github.com/your-username/dsa-collection",
    demo: "https://dsa-collection-demo.vercel.app",
  },
  {
    id: 4,
    title: "Future Interns Internship Projects",
    description:
      "Industry-oriented internship projects focusing on practical product development, collaboration, and deployment.",
    technologies: ["React", "Node.js", "MySQL", "Git"],
    category: "Full Stack",
    github: "https://github.com/your-username/future-interns-projects",
    demo: "https://future-interns-projects.vercel.app",
  },
];
