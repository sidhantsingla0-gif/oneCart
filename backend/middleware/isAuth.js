import jwt from 'jsonwebtoken';


const isAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers?.authorization || "";
        const bearerToken = authHeader.startsWith("Bearer ")
            ? authHeader.slice(7).trim()
            : null;
        const token = req.cookies?.token || bearerToken;

        if (!token) {
            return res.status(401).json({ message: "No token" });
        }

        let verifyToken = jwt.verify(token, process.env.JWT_SECRET);

        req.userId = verifyToken.id;

        next();
    } catch (error) {
        console.log("JWT ERROR:", error.message);
        return res.status(401).json({ message: "Invalid token" });
    }
}


export default isAuth;