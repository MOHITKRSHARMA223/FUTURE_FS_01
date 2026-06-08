import { signAdminToken, validateAdminCredentials } from "../utils/adminAuth.js";

export const loginAdmin = async (req, res) => {
  const { username, password } = req.body || {};

  if (!validateAdminCredentials(username, password)) {
    return res.status(401).json({ message: "Invalid admin credentials." });
  }

  const token = signAdminToken({ username: username.trim() });

  return res.status(200).json({
    message: "Admin login successful.",
    token,
    admin: {
      username: username.trim(),
      role: "admin",
    },
  });
};

export const getAdminSession = async (req, res) => {
  return res.status(200).json({
    admin: {
      username: req.admin.sub,
      role: req.admin.role,
    },
  });
};
