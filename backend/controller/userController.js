import bcrypt from "bcryptjs";
import User from "../model/userModel.js";
import { validateAddress } from "../utils/validateAddress.js";

const toSafeUser = (user) => {
    const obj = user.toObject ? user.toObject() : { ...user };
    delete obj.password;
    return obj;
};

const normalizeLabel = (label) => {
    const cleaned = String(label || "Home").trim();
    return cleaned ? cleaned.slice(0, 24) : "Home";
};

export const getCurrentUser = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        let user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        res.status(200).json({ user });

    } catch (error) {
        console.log(error);
        return res.status(500).json({ message: `getCurrentUser error ${error}` });
    }
};

export const updateProfile = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const name = String(req.body?.name || "").trim();
        const phone = String(req.body?.phone || "").trim();

        if (name.length < 2) {
            return res.status(400).json({ message: "Name must be at least 2 characters" });
        }
        if (phone && !/^[6-9]\d{9}$/.test(phone)) {
            return res.status(400).json({ message: "Please enter a valid 10-digit mobile number" });
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            { name, phone },
            { new: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.status(200).json({ user, message: "Profile updated successfully" });
    } catch (error) {
        console.error("updateProfile error:", error);
        return res.status(500).json({ message: "Failed to update profile" });
    }
};

export const changePassword = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { currentPassword, newPassword } = req.body;
        if (!newPassword || String(newPassword).length < 8) {
            return res.status(400).json({ message: "New password must be at least 8 characters long" });
        }

        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        if (user.hasSetPassword !== false) {
            if (!currentPassword) {
                return res.status(400).json({ message: "Current password is required" });
            }
            const isMatch = await bcrypt.compare(String(currentPassword), user.password);
            if (!isMatch) {
                return res.status(400).json({ message: "Current password is incorrect" });
            }
        }

        user.password = await bcrypt.hash(String(newPassword), 10);
        user.hasSetPassword = true;
        await user.save();

        return res.status(200).json({
            user: toSafeUser(user),
            message: "Password updated successfully",
        });
    } catch (error) {
        console.error("changePassword error:", error);
        return res.status(500).json({ message: "Failed to update password" });
    }
};

export const addAddress = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { error, sanitizedAddress } = validateAddress(req.body);
        if (error) {
            return res.status(400).json({ message: error });
        }

        const user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const label = normalizeLabel(req.body?.label);
        const makeDefault = Boolean(req.body?.isDefault) || user.addresses.length === 0;

        if (makeDefault) {
            user.addresses.forEach((addr) => {
                addr.isDefault = false;
            });
        }

        user.addresses.push({
            ...sanitizedAddress,
            label,
            isDefault: makeDefault,
        });

        await user.save();
        return res.status(201).json({
            user,
            addresses: user.addresses,
            message: "Address saved successfully",
        });
    } catch (error) {
        console.error("addAddress error:", error);
        return res.status(500).json({ message: "Failed to save address" });
    }
};

export const updateAddress = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { addressId } = req.params;
        const { error, sanitizedAddress } = validateAddress(req.body);
        if (error) {
            return res.status(400).json({ message: error });
        }

        const user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const target = user.addresses.id(addressId);
        if (!target) {
            return res.status(404).json({ message: "Address not found" });
        }

        const wantDefault = req.body?.isDefault !== undefined ? Boolean(req.body.isDefault) : target.isDefault;
        if (wantDefault) {
            user.addresses.forEach((addr) => {
                addr.isDefault = false;
            });
        }

        Object.assign(target, {
            ...sanitizedAddress,
            label: normalizeLabel(req.body?.label ?? target.label),
            isDefault: wantDefault,
        });

        if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
            user.addresses[0].isDefault = true;
        }

        await user.save();
        return res.status(200).json({
            user,
            addresses: user.addresses,
            message: "Address updated successfully",
        });
    } catch (error) {
        console.error("updateAddress error:", error);
        return res.status(500).json({ message: "Failed to update address" });
    }
};

export const deleteAddress = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { addressId } = req.params;
        const user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const target = user.addresses.id(addressId);
        if (!target) {
            return res.status(404).json({ message: "Address not found" });
        }

        const wasDefault = target.isDefault;
        target.deleteOne();

        if (wasDefault && user.addresses.length > 0) {
            user.addresses[0].isDefault = true;
        }

        await user.save();
        return res.status(200).json({
            user,
            addresses: user.addresses,
            message: "Address removed",
        });
    } catch (error) {
        console.error("deleteAddress error:", error);
        return res.status(500).json({ message: "Failed to delete address" });
    }
};

export const setDefaultAddress = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { addressId } = req.params;
        const user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const target = user.addresses.id(addressId);
        if (!target) {
            return res.status(404).json({ message: "Address not found" });
        }

        user.addresses.forEach((addr) => {
            addr.isDefault = addr._id.toString() === addressId;
        });

        await user.save();
        return res.status(200).json({
            user,
            addresses: user.addresses,
            message: "Default address updated",
        });
    } catch (error) {
        console.error("setDefaultAddress error:", error);
        return res.status(500).json({ message: "Failed to set default address" });
    }
};
