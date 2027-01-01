import jwt from 'jsonwebtoken';

const adminAuth = async (req, res, next) => {
  try {
    let token = req.cookies?.adminToken || req.cookies?.token;
    if (!token) {
      return res.status(401).json({ message: "Not Authorized login again" });
    }

    let verifyToken = jwt.verify(token, process.env.JWT_SECRET);
    if (!verifyToken || !process.env.ADMIN_EMAIL || verifyToken.id !== process.env.ADMIN_EMAIL) {
      return res.status(403).json({ message: "Forbidden: Admin access required" });
    }
    
    req.adminEmail = process.env.ADMIN_EMAIL;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: "Not Authorized login again, invalid token" });
    }
    console.log("adminAuth error", error.message);
    return res.status(500).json({ message: `adminAuth error ${error.message}` });
  }
}

export default adminAuth;
