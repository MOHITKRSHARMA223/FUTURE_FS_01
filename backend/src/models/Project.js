import mongoose from "mongoose";

const ProjectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, default: "" },
    technologies: { type: [String], default: [] },
    imageFileName: { type: String, default: "" },
    imageFilePath: { type: String, default: "" },
    imageFileType: { type: String, default: "" },
    gallery: { type: [Object], default: [] },
    github: { type: String, default: "" },
    demo: { type: String, default: "" },
    status: { type: String, default: "completed" },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const Project = mongoose.models.Project || mongoose.model("Project", ProjectSchema);
export default Project;
