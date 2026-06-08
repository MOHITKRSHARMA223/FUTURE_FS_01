import { verifyAdminToken } from "../utils/adminAuth.js";

const getTokenFromRequest = (req) => {
  const authorizationHeader = req.headers.authorization || "";

  if (authorizationHeader.startsWith("Bearer ")) {
    return authorizationHeader.slice(7).trim();
  }

  return req.headers["x-admin-token"] || "";
};

export const requireAdminAuth = (req, res, next) => {
  const token = getTokenFromRequest(req);
  const payload = verifyAdminToken(token);

  if (!payload) {
    return res.status(401).json({ message: "Unauthorized access." });
  }

  req.admin = payload;
  return next();
};
