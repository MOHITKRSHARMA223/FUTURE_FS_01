import { randomUUID } from "crypto";
import { createReadStream } from "fs";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import multer from "multer";
import mongoose from "mongoose";
import ProjectModel from "../models/Project.js";

const STORAGE_DIR = path.join(process.cwd(), "storage", "projects");
const IMAGES_DIR = path.join(STORAGE_DIR, "images");
const INDEX_FILE = path.join(STORAGE_DIR, "index.json");

const MAX_FILE_SIZE = 12 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_SIZE } });

const ensureStorage = async () => {
  await mkdir(IMAGES_DIR, { recursive: true });
};

const safeReadJson = async (filePath, fallbackValue) => {
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") return fallbackValue;
    throw error;
  }
};

const loadProjects = async () => safeReadJson(INDEX_FILE, []);
const saveProjects = async (projects) => {
  await ensureStorage();
  await writeFile(INDEX_FILE, JSON.stringify(projects, null, 2), "utf8");
};

const buildError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isValidUrl = (value) => {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_e) {
    return false;
  }
};

const sortByOrder = (items) =>
  items
    .slice()
    .sort((a, b) => {
      if (a.order !== b.order) return Number(a.order) - Number(b.order);
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

const getImageExtension = (mimeType, originalName) => {
  if (mimeType === "image/jpeg") return originalName.toLowerCase().endsWith(".jpeg") ? ".jpeg" : ".jpg";
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  return path.extname(originalName).toLowerCase() || "";
};

const deleteStoredFile = async (filePath) => {
  await unlink(filePath).catch(() => {});
};

// support single thumbnail and multiple gallery images
export const projectUploadMiddleware = upload.fields([
  { name: "projectImage", maxCount: 1 },
  { name: "projectImages", maxCount: 6 },
]);

const toPayload = (project) => ({
  id: project.id || project._id,
  title: project.title,
  description: project.description,
  category: project.category,
  technologies: project.technologies || [],
  imageUrl: project.imageFileName ? `/api/projects/${project.id || project._id}/image` : null,
  github: project.github || "",
  demo: project.demo || "",
  status: project.status || "completed",
  featured: Boolean(project.featured),
  order: project.order,
  createdAt: project.createdAt,
  updatedAt: project.updatedAt,
  gallery: project.gallery || [],
});

const usingDb = () => mongoose.connection && mongoose.connection.readyState === 1;

export const listProjects = async (_req, res, next) => {
  try {
    if (usingDb()) {
      const docs = await ProjectModel.find().sort({ order: 1, createdAt: -1 }).lean();
      return res.status(200).json({ projects: docs.map(toPayload) });
    }

    const projects = await loadProjects();
    const payload = sortByOrder(projects).map(toPayload);
    return res.status(200).json({ projects: payload });
  } catch (error) {
    return next(error);
  }
};

export const createProject = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category = "",
      technologies = "",
      github = "",
      demo = "",
      status = "completed",
      featured = false,
    } = req.body;

    const file = req.files && req.files.projectImage && req.files.projectImage[0];
    const galleryFiles = (req.files && req.files.projectImages) || [];

    if (!title?.trim() || !description?.trim()) {
      throw buildError("Project title and description are required.");
    }

    if (github && !isValidUrl(github)) throw buildError("Please enter a valid GitHub URL.");
    if (demo && !isValidUrl(demo)) throw buildError("Please enter a valid Live Demo URL.");

    const gallery = [];

    if (file) {
      if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) throw buildError("Only JPG, PNG, and WEBP images are allowed.");
      const ext = getImageExtension(file.mimetype, file.originalname);
      const imageFileName = `${Date.now()}-${randomUUID()}${ext}`;
      const imageFilePath = path.join(IMAGES_DIR, imageFileName);
      await ensureStorage();
      await writeFile(imageFilePath, file.buffer);

      // primary image
      const primary = { imageFileName, imageFilePath, imageFileType: file.mimetype };

      // gallery uploads
      for (const gf of galleryFiles) {
        if (!ALLOWED_IMAGE_TYPES.has(gf.mimetype)) continue;
        const gext = getImageExtension(gf.mimetype, gf.originalname);
        const gname = `${Date.now()}-${randomUUID()}${gext}`;
        const gpath = path.join(IMAGES_DIR, gname);
        await writeFile(gpath, gf.buffer);
        gallery.push({ imageFileName: gname, imageFilePath: gpath, imageFileType: gf.mimetype });
      }

      if (usingDb()) {
        const count = await ProjectModel.countDocuments();
        const proj = await ProjectModel.create({
          title: title.trim(),
          description: description.trim(),
          category: category.trim(),
          technologies: Array.isArray(technologies) ? technologies : (technologies || "").split(",").map((s) => s.trim()).filter(Boolean),
          imageFileName: primary.imageFileName,
          imageFilePath: primary.imageFilePath,
          imageFileType: primary.imageFileType,
          gallery,
          github: github.trim(),
          demo: demo.trim(),
          status: (status || "completed").toLowerCase(),
          featured: featured === true || featured === "true" || featured === 1 || featured === "1",
          order: count + 1,
        });

        // emit socket event
        req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'create', project: toPayload(proj) });

        return res.status(201).json({ message: "Project created.", project: toPayload(proj) });
      }

      const projects = await loadProjects();
      const nextOrder = projects.length ? Math.max(...projects.map((p) => Number(p.order) || 0)) + 1 : 1;
      const now = new Date().toISOString();
      const project = {
        id: randomUUID(),
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        technologies: Array.isArray(technologies) ? technologies : (technologies || "").split(",").map((s) => s.trim()).filter(Boolean),
        imageFileName: imageFileName,
        imageFilePath: imageFilePath,
        imageFileType: file.mimetype,
        gallery,
        github: github.trim(),
        demo: demo.trim(),
        status: (status || "completed").toLowerCase(),
        featured: featured === true || featured === "true" || featured === 1 || featured === "1",
        order: nextOrder,
        createdAt: now,
        updatedAt: now,
      };

      projects.push(project);
      await saveProjects(projects);

      req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'create', project: toPayload(project) });

      return res.status(201).json({ message: "Project created.", project: toPayload(project) });
    }

    // no primary image; still support creation
    if (usingDb()) {
      const count = await ProjectModel.countDocuments();
      const proj = await ProjectModel.create({
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        technologies: Array.isArray(technologies) ? technologies : (technologies || "").split(",").map((s) => s.trim()).filter(Boolean),
        gallery,
        github: github.trim(),
        demo: demo.trim(),
        status: (status || "completed").toLowerCase(),
        featured: featured === true || featured === "true" || featured === 1 || featured === "1",
        order: count + 1,
      });
      req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'create', project: toPayload(proj) });
      return res.status(201).json({ message: "Project created.", project: toPayload(proj) });
    }

    const projectsNoImg = await loadProjects();
    const nextOrderNoImg = projectsNoImg.length ? Math.max(...projectsNoImg.map((p) => Number(p.order) || 0)) + 1 : 1;
    const now2 = new Date().toISOString();
    const projectNoImg = {
      id: randomUUID(),
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      technologies: Array.isArray(technologies) ? technologies : (technologies || "").split(",").map((s) => s.trim()).filter(Boolean),
      imageFileName: "",
      imageFilePath: "",
      imageFileType: "",
      gallery,
      github: github.trim(),
      demo: demo.trim(),
      status: (status || "completed").toLowerCase(),
      featured: featured === true || featured === "true" || featured === 1 || featured === "1",
      order: nextOrderNoImg,
      createdAt: now2,
      updatedAt: now2,
    };
    projectsNoImg.push(projectNoImg);
    await saveProjects(projectsNoImg);
    req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'create', project: toPayload(projectNoImg) });
    return res.status(201).json({ message: "Project created.", project: toPayload(projectNoImg) });
  } catch (error) {
    return next(error);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category = "",
      technologies = "",
      github = "",
      demo = "",
      status = "completed",
      featured = false,
    } = req.body;
    const file = req.files && req.files.projectImage && req.files.projectImage[0];
    const galleryFiles = (req.files && req.files.projectImages) || [];

    if (!title?.trim() || !description?.trim()) throw buildError("Project title and description are required.");
    if (github && !isValidUrl(github)) throw buildError("Please enter a valid GitHub URL.");
    if (demo && !isValidUrl(demo)) throw buildError("Please enter a valid Live Demo URL.");

    if (usingDb()) {
      const proj = await ProjectModel.findById(req.params.id);
      if (!proj) throw buildError("Project not found.", 404);

      if (file) {
        if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) throw buildError("Only JPG, PNG, and WEBP images are allowed.");
        const ext = getImageExtension(file.mimetype, file.originalname);
        const imageFileName = `${Date.now()}-${randomUUID()}${ext}`;
        const imageFilePath = path.join(IMAGES_DIR, imageFileName);
        await ensureStorage();
        await writeFile(imageFilePath, file.buffer);
        if (proj.imageFilePath) await deleteStoredFile(proj.imageFilePath);
        proj.imageFileName = imageFileName;
        proj.imageFilePath = imageFilePath;
        proj.imageFileType = file.mimetype;
      }

      // gallery add
      for (const gf of galleryFiles) {
        if (!ALLOWED_IMAGE_TYPES.has(gf.mimetype)) continue;
        const gext = getImageExtension(gf.mimetype, gf.originalname);
        const gname = `${Date.now()}-${randomUUID()}${gext}`;
        const gpath = path.join(IMAGES_DIR, gname);
        await writeFile(gpath, gf.buffer);
        proj.gallery.push({ imageFileName: gname, imageFilePath: gpath, imageFileType: gf.mimetype });
      }

      proj.title = title.trim();
      proj.description = description.trim();
      proj.category = category.trim();
      proj.technologies = Array.isArray(technologies) ? technologies : (technologies || "").split(",").map((s) => s.trim()).filter(Boolean);
      proj.github = github.trim();
      proj.demo = demo.trim();
      proj.status = (status || "completed").toLowerCase();
      proj.featured = featured === true || featured === "true" || featured === 1 || featured === "1";
      proj.updatedAt = new Date().toISOString();

      await proj.save();
      req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'update', project: toPayload(proj) });
      return res.status(200).json({ message: "Project updated.", project: toPayload(proj) });
    }

    const projects = await loadProjects();
    const index = projects.findIndex((p) => p.id === req.params.id);
    if (index === -1) throw buildError("Project not found.", 404);

    const current = projects[index];
    let nextFile = current;

    if (file) {
      if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) throw buildError("Only JPG, PNG, and WEBP images are allowed.");
      const ext = getImageExtension(file.mimetype, file.originalname);
      const imageFileName = `${Date.now()}-${randomUUID()}${ext}`;
      const imageFilePath = path.join(IMAGES_DIR, imageFileName);
      await ensureStorage();
      await writeFile(imageFilePath, file.buffer);
      await deleteStoredFile(current.imageFilePath);
      nextFile = { ...current, imageFileName, imageFilePath, imageFileType: file.mimetype };
    }

    // gallery files
    for (const gf of galleryFiles) {
      if (!ALLOWED_IMAGE_TYPES.has(gf.mimetype)) continue;
      const gext = getImageExtension(gf.mimetype, gf.originalname);
      const gname = `${Date.now()}-${randomUUID()}${gext}`;
      const gpath = path.join(IMAGES_DIR, gname);
      await writeFile(gpath, gf.buffer);
      nextFile.gallery = nextFile.gallery || [];
      nextFile.gallery.push({ imageFileName: gname, imageFilePath: gpath, imageFileType: gf.mimetype });
    }

    const updated = {
      ...nextFile,
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      technologies: Array.isArray(technologies) ? technologies : (technologies || "").split(",").map((s) => s.trim()).filter(Boolean),
      github: github.trim(),
      demo: demo.trim(),
      status: (status || "completed").toLowerCase(),
      featured: featured === true || featured === "true" || featured === 1 || featured === "1",
      updatedAt: new Date().toISOString(),
    };

    projects[index] = updated;
    await saveProjects(projects);

    req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'update', project: toPayload(updated) });

    return res.status(200).json({ message: "Project updated.", project: toPayload(updated) });
  } catch (error) {
    return next(error);
  }
};

export const deleteProject = async (req, res, next) => {
  try {
    if (usingDb()) {
      const proj = await ProjectModel.findById(req.params.id);
      if (!proj) throw buildError("Project not found.", 404);
      if (proj.imageFilePath) await deleteStoredFile(proj.imageFilePath);
      for (const g of proj.gallery || []) if (g.imageFilePath) await deleteStoredFile(g.imageFilePath);
      await proj.deleteOne();

      // re-order remaining
      const docs = await ProjectModel.find().sort({ order: 1 });
      for (let i = 0; i < docs.length; i++) {
        docs[i].order = i + 1;
        await docs[i].save();
      }

      req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'delete', id: req.params.id });
      return res.status(200).json({ message: "Project deleted." });
    }

    const projects = await loadProjects();
    const index = projects.findIndex((p) => p.id === req.params.id);
    if (index === -1) throw buildError("Project not found.", 404);

    const [removed] = projects.splice(index, 1);
    await deleteStoredFile(removed.imageFilePath);
    for (const g of removed.gallery || []) if (g.imageFilePath) await deleteStoredFile(g.imageFilePath);

    const normalized = projects
      .sort((a, b) => Number(a.order) - Number(b.order))
      .map((p, i) => ({ ...p, order: i + 1 }));

    await saveProjects(normalized);
    req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'delete', id: req.params.id });
    return res.status(200).json({ message: "Project deleted." });
  } catch (error) {
    return next(error);
  }
};

export const reorderProjects = async (req, res, next) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds)) throw buildError("orderedIds must be an array of project ids.");
    if (usingDb()) {
      const docs = await ProjectModel.find();
      const byId = new Map(docs.map((d) => [String(d._id), d]));
      const ordered = [];
      const seen = new Set();
      for (const id of orderedIds) {
        if (!byId.has(id) || seen.has(id)) continue;
        ordered.push(byId.get(id));
        seen.add(id);
      }
      for (const d of docs) if (!seen.has(String(d._id))) ordered.push(d);
      const now = new Date().toISOString();
      for (let i = 0; i < ordered.length; i++) {
        ordered[i].order = i + 1;
        ordered[i].updatedAt = now;
        await ordered[i].save();
      }
      const out = await ProjectModel.find().sort({ order: 1 }).lean();
      req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'reorder' });
      return res.status(200).json({ message: "Projects reordered.", projects: out.map(toPayload) });
    }

    const projects = await loadProjects();
    const byId = new Map(projects.map((p) => [p.id, p]));
    const seen = new Set();
    const ordered = [];
    for (const id of orderedIds) {
      if (!byId.has(id) || seen.has(id)) continue;
      ordered.push(byId.get(id));
      seen.add(id);
    }
    for (const p of projects) if (!seen.has(p.id)) ordered.push(p);
    const now = new Date().toISOString();
    const reordered = ordered.map((p, idx) => ({ ...p, order: idx + 1, updatedAt: now }));
    await saveProjects(reordered);
    req.app && req.app.get && req.app.get('io') && req.app.get('io').emit('projects:updated', { action: 'reorder' });
    return res.status(200).json({ message: "Projects reordered.", projects: sortByOrder(reordered).map(toPayload) });
  } catch (error) {
    return next(error);
  }
};

export const viewProjectImage = async (req, res, next) => {
  try {
    if (usingDb()) {
      const proj = await ProjectModel.findById(req.params.id).lean();
      if (!proj) throw buildError("Project not found.", 404);
      if (!proj.imageFilePath) return res.status(404).json({ message: "No image found." });
      res.setHeader("Content-Type", proj.imageFileType || "image/jpeg");
      res.setHeader("Content-Disposition", `inline; filename=\"${proj.imageFileName}\"`);
      const stream = createReadStream(proj.imageFilePath);
      stream.on("error", next);
      stream.pipe(res);
      return;
    }

    const projects = await loadProjects();
    const project = projects.find((p) => p.id === req.params.id);
    if (!project) throw buildError("Project not found.", 404);
    if (!project.imageFilePath) return res.status(404).json({ message: "No image found." });
    res.setHeader("Content-Type", project.imageFileType || "image/jpeg");
    res.setHeader("Content-Disposition", `inline; filename=\"${project.imageFileName}\"`);
    const stream = createReadStream(project.imageFilePath);
    stream.on("error", next);
    stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

export const viewProjectGalleryImage = async (req, res, next) => {
  try {
    const idx = Number(req.params.idx || 0);
    if (usingDb()) {
      const proj = await ProjectModel.findById(req.params.id).lean();
      if (!proj) throw buildError("Project not found.", 404);
      const img = (proj.gallery || [])[idx];
      if (!img) throw buildError("Image not found.", 404);
      res.setHeader("Content-Type", img.imageFileType || "image/jpeg");
      const stream = createReadStream(img.imageFilePath);
      stream.on("error", next);
      stream.pipe(res);
      return;
    }

    const projects = await loadProjects();
    const project = projects.find((p) => p.id === req.params.id);
    if (!project) throw buildError("Project not found.", 404);
    const img = (project.gallery || [])[idx];
    if (!img) throw buildError("Image not found.", 404);
    res.setHeader("Content-Type", img.imageFileType || "image/jpeg");
    const stream = createReadStream(img.imageFilePath);
    stream.on("error", next);
    stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};
