import express from "express";
import isAuth from "../middleware/isAuth.js";
import { clearWishlist, getWishlist, toggleWishlist } from "../controller/wishlistController.js";

const wishlistRoutes = express.Router();

wishlistRoutes.get("/", isAuth, getWishlist);
wishlistRoutes.post("/toggle", isAuth, toggleWishlist);
wishlistRoutes.delete("/clear", isAuth, clearWishlist);

export default wishlistRoutes;
