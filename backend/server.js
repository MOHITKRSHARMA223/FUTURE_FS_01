import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDatabase from "./src/config/db.js";
import adminAuthRoutes from "./src/routes/adminAuthRoutes.js";
import contactRoutes from "./src/routes/contactRoutes.js";
import contactInfoRoutes from "./src/routes/contactInfoRoutes.js";
import contactMessagesRoutes from "./src/routes/contactMessagesRoutes.js";
import inboxRoutes from "./src/routes/inboxRoutes.js";
import certificationRoutes from "./src/routes/certificationRoutes.js";
import communityRoutes from "./src/routes/communityRoutes.js";
import projectRoutes from "./src/routes/projectRoutes.js";
import profilePhotoRoutes from "./src/routes/profilePhotoRoutes.js";
import resumeRoutes from "./src/routes/resumeRoutes.js";
import skillsRoutes from "./src/routes/skillsRoutes.js";
import educationRoutes from "./src/routes/educationRoutes.js";
import path from 'path';
import { notFound, errorHandler } from "./src/middleware/errorHandler.js";

dotenv.config();
// basic startup info
console.log('Starting backend...');
console.log(`Working directory: ${process.cwd()}`);

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err && err.stack ? err.stack : err);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const allowedOrigins = new Set([
  CLIENT_URL,
  CLIENT_URL.replace("localhost", "127.0.0.1"),
  CLIENT_URL.replace("127.0.0.1", "localhost"),
]);

const isOriginAllowed = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  if (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:")) return true;
  return false;
};

// Dynamic CORS configuration to handle standard requests and prevent crash errors
app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const isWebhook = req.path === '/api/inbox/webhook' || req.originalUrl === '/api/inbox/webhook';
    if (isWebhook || isOriginAllowed(origin)) {
      callback(null, { origin: true, credentials: true });
    } else {
      callback(null, { origin: false });
    }
  })
);

// ensure preflight allows common auth and webhook headers dynamically
app.options('*', cors((req, callback) => {
  const origin = req.header('Origin');
  const isWebhook = req.path === '/api/inbox/webhook' || req.originalUrl === '/api/inbox/webhook';
  const options = {
    methods: ['GET','HEAD','PUT','PATCH','POST','DELETE','OPTIONS'],
    allowedHeaders: ['Content-Type','Authorization','X-Requested-With','Origin','Accept','x-inbox-signature','x-inbox-secret','x-admin-token'],
    credentials: true,
  };
  if (isWebhook || isOriginAllowed(origin)) {
    options.origin = true;
  } else {
    options.origin = false;
  }
  callback(null, options);
}));
// capture raw body for webhook HMAC verification
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok", message: "Portfolio API is running" });
});

app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/contact-messages", contactMessagesRoutes);
app.use("/api/inbox", inboxRoutes);
app.use("/api/contact-info", contactInfoRoutes);
app.use("/api/certifications", certificationRoutes);
app.use("/api/communities", communityRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/profile-photo", profilePhotoRoutes);
app.use("/api/resume", resumeRoutes);
app.use('/api/skills', skillsRoutes);
app.use('/api/education', educationRoutes);

// serve storage (icons, images) statically
app.use('/storage', express.static(path.join(process.cwd(),'storage')));

app.use(notFound);
app.use(errorHandler);

// Try connecting to DB but don't block server start indefinitely.
let serverStarted = false;
const startServer = () => {
  if (serverStarted) return;
  serverStarted = true;
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });

  import('socket.io')
    .then(({ Server }) => {
      const io = new Server(server, {
        cors: {
          origin: (origin, callback) => {
            if (isOriginAllowed(origin)) {
              callback(null, true);
            } else {
              callback(new Error(`CORS blocked for origin: ${origin}`));
            }
          },
          credentials: true,
        }
      });
      app.set('io', io);
      io.on('connection', (socket) => {
        socket.on('disconnect', () => {});
      });
      console.log('Socket.IO attached');
    })
    .catch(() => {
      console.warn('Socket.IO not available (install socket.io to enable real-time features).');
    });
};

console.log('Attempting to connect to database (will fallback to start server after 5s)');
connectDatabase()
  .then(() => {
    console.log('Database connection step finished');
    startServer();
  })
  .catch((error) => {
    console.error("Database connection failed:", error.message);
    // do not exit; start server anyway
    startServer();
  });

// Fallback: if DB connect stalls, start server after 5 seconds
setTimeout(() => {
  if (!serverStarted) {
    console.warn('Database connect timed out — starting server anyway');
    startServer();
  }
}, 5000);
