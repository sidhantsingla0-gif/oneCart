import express from 'express';
import isAuth from '../middleware/isAuth.js';
import {
    getCurrentUser,
    updateProfile,
    changePassword,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
} from '../controller/userController.js';
import { getAdmin } from '../controller/authController.js';
import adminAuth from '../middleware/adminAuth.js';

let userRoutes = express.Router();

userRoutes.get("/getCurrentUser", isAuth, getCurrentUser);
userRoutes.put("/profile", isAuth, updateProfile);
userRoutes.put("/change-password", isAuth, changePassword);
userRoutes.post("/addresses", isAuth, addAddress);
userRoutes.put("/addresses/:addressId", isAuth, updateAddress);
userRoutes.delete("/addresses/:addressId", isAuth, deleteAddress);
userRoutes.patch("/addresses/:addressId/default", isAuth, setDefaultAddress);
userRoutes.get("/getadmin", adminAuth, getAdmin);

export default userRoutes;