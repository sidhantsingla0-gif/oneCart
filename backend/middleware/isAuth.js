import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const isAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers?.authorization || "";
    const bearerToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;
    const cookieToken = req.cookies?.token || null;

    const candidates = [bearerToken, cookieToken].filter(Boolean);
    if (candidates.length === 0) {
      return res.status(401).json({ message: "No token" });
    }

    for (const candidate of candidates) {
      try {
        const decoded = jwt.verify(candidate, process.env.JWT_SECRET);
        if (decoded?.id && mongoose.Types.ObjectId.isValid(String(decoded.id))) {
          req.userId = String(decoded.id);
          return next();
        }
      } catch {
        // Try next candidate token
      }
    }

    return res.status(401).json({ message: "Invalid token" });
  } catch (error) {
    console.log("JWT ERROR:", error.message);
    return res.status(401).json({ message: "Invalid token" });
  }
};

export default isAuth;
