import { createHmac, timingSafeEqual } from "crypto";

const ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || "port2-admin-secret";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123!";
const ADMIN_TOKEN_TTL_HOURS = Number.parseInt(process.env.ADMIN_TOKEN_TTL_HOURS || "12", 10);

const base64UrlEncode = (value) => Buffer.from(value).toString("base64url");
const base64UrlDecode = (value) => Buffer.from(value, "base64url").toString("utf8");

const safeEqual = (left, right) => {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
};

export const getAdminCredentials = () => ({
  username: ADMIN_USERNAME,
  password: ADMIN_PASSWORD,
});

export const signAdminToken = ({ username }) => {
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + ADMIN_TOKEN_TTL_HOURS * 60 * 60 * 1000);
  const payload = {
    sub: username,
    role: "admin",
    iat: issuedAt.toISOString(),
    exp: expiresAt.toISOString(),
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = createHmac("sha256", ADMIN_TOKEN_SECRET).update(encodedPayload).digest("base64url");

  return `${encodedPayload}.${signature}`;
};

export const verifyAdminToken = (token) => {
  if (!token || !token.includes(".")) {
    return null;
  }

  const [encodedPayload, signature] = token.split(".");
  const expectedSignature = createHmac("sha256", ADMIN_TOKEN_SECRET).update(encodedPayload).digest("base64url");

  if (!safeEqual(signature, expectedSignature)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));

    if (payload.role !== "admin") {
      return null;
    }

    if (!payload.exp || Date.now() > new Date(payload.exp).getTime()) {
      return null;
    }

    return payload;
  } catch (_error) {
    return null;
  }
};

export const validateAdminCredentials = (username, password) => {
  const credentials = getAdminCredentials();

  return safeEqual(username || "", credentials.username) && safeEqual(password || "", credentials.password);
};
