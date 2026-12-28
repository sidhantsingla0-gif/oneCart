import jwt from "jsonwebtoken";
import validator from "validator";

const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let cacheExpiresAt = 0;

/**
 * Fetch and cache Google's public X.509 certificates used to verify Firebase ID tokens.
 */
async function getGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cacheExpiresAt) {
    return cachedCerts;
  }

  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Google public certificates (${response.status})`);
  }

  const cacheControl = response.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = await response.json();
  cacheExpiresAt = now + maxAgeSeconds * 1000;
  return cachedCerts;
}

/**
 * Verify a Firebase ID token against Google's public certificates and project claims.
 */
export async function verifyFirebaseToken(
  idToken,
  projectId = process.env.FIREBASE_PROJECT_ID || "loginonecart-8472f"
) {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Firebase ID token");
  }

  const decodedComplete = jwt.decode(idToken, { complete: true });
  if (!decodedComplete || !decodedComplete.header) {
    throw new Error("Malformed Firebase ID token");
  }

  const { alg, kid } = decodedComplete.header;
  if (alg !== "RS256" || !kid) {
    throw new Error("Invalid Firebase ID token header");
  }

  let certs = await getGooglePublicCerts(false);
  if (!certs[kid]) {
    certs = await getGooglePublicCerts(true);
  }

  const publicKey = certs[kid];
  if (!publicKey) {
    throw new Error("Unknown Firebase signing key");
  }

  const verified = jwt.verify(idToken, publicKey, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });

  if (!verified || typeof verified !== "object") {
    throw new Error("Invalid Firebase ID token payload");
  }

  if (typeof verified.sub !== "string" || verified.sub.trim() === "") {
    throw new Error("Invalid Firebase subject claim");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (typeof verified.auth_time === "number" && verified.auth_time > nowSeconds + 60) {
    throw new Error("Invalid auth_time claim");
  }

  if (!verified.email || !validator.isEmail(String(verified.email))) {
    throw new Error("Verified email missing from token");
  }

  if (verified.email_verified !== true) {
    const err = new Error("Google email address is not verified");
    err.status = 403;
    throw err;
  }

  const normalizedEmail = String(verified.email).trim().toLowerCase();
  const displayName =
    typeof verified.name === "string" && verified.name.trim()
      ? verified.name.trim()
      : normalizedEmail.split("@")[0];

  return {
    uid: verified.sub,
    email: normalizedEmail,
    name: displayName,
    emailVerified: true,
  };
}
