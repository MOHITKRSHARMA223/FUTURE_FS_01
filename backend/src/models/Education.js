import mongoose from 'mongoose';

const EducationSchema = new mongoose.Schema(
  {
    collegeName: { type: String, required: true },
    degree: { type: String, required: true },
    branch: { type: String, required: true },
    startYear: { type: Number, required: true },
    endYear: { type: Number, required: true },
    logoFileName: { type: String, default: '' },
    logoFilePath: { type: String, default: '' },
    logoFileType: { type: String, default: '' },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.Education || mongoose.model('Education', EducationSchema);
