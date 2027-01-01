import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaUser,
  FaMapMarkerAlt,
  FaLock,
  FaBoxOpen,
  FaHeart,
  FaShoppingCart,
  FaPlus,
  FaTrash,
  FaEdit,
  FaCheckCircle,
} from "react-icons/fa";
import { IoEye, IoEyeOutline } from "react-icons/io5";
import { toast } from "react-toastify";
import Tittle from "../component/Tittle";
import axios, { clearAuthToken } from "../config/axios";
import { userDataContext } from "../context/UserContext.jsx";
import { shopDataContext } from "../context/ShopContext.jsx";

const EMPTY_ADDRESS = {
  label: "Home",
  firstName: "",
  lastName: "",
  email: "",
  street: "",
  city: "",
  state: "",
  pinCode: "",
  country: "India",
  phoneNumber: "",
  isDefault: false,
};

function Account() {
  const { userData, setUserData } = useContext(userDataContext);
  const { currency, getCartCount, getWishlistCount } = useContext(shopDataContext);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("profile");
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Profile form state
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Address form state
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [savingAddress, setSavingAddress] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!userData) return;
    setProfileName(userData.name || "");
    setProfilePhone(userData.phone || "");
  }, [userData]);

  useEffect(() => {
    const fetchOrders = async () => {
      setOrdersLoading(true);
      try {
        const result = await axios.post("/api/order/userorders", {});
        if (Array.isArray(result.data)) {
          setOrders([...result.data].reverse());
        }
      } catch (error) {
        console.error("Failed to fetch user orders:", error.message);
      } finally {
        setOrdersLoading(false);
      }
    };
    fetchOrders();
  }, []);

  const handleLogout = async () => {
    try {
      await axios.get("/api/auth/logout");
    } catch (error) {
      console.error(error);
    } finally {
      clearAuthToken();
      setUserData(null);
      navigate("/login");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileName.trim().length < 2) {
      toast.error("Name must be at least 2 characters");
      return;
    }
    if (profilePhone && !/^[6-9]\d{9}$/.test(profilePhone)) {
      toast.error("Please enter a valid 10-digit mobile number");
      return;
    }

    setSavingProfile(true);
    try {
      const result = await axios.put("/api/user/profile", {
        name: profileName.trim(),
        phone: profilePhone.trim(),
      });
      if (result.data?.user) {
        setUserData(result.data.user);
      }
      toast.success(result.data?.message || "Profile updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const openNewAddressForm = () => {
    const nameParts = (userData?.name || "").trim().split(/\s+/);
    setEditingAddressId(null);
    setAddressForm({
      ...EMPTY_ADDRESS,
      firstName: nameParts[0] || "",
      lastName: nameParts.slice(1).join(" ") || "",
      email: userData?.email || "",
      phoneNumber: userData?.phone || "",
      isDefault: (userData?.addresses || []).length === 0,
    });
    setShowAddressForm(true);
  };

  const openEditAddressForm = (addr) => {
    setEditingAddressId(addr._id);
    setAddressForm({
      label: addr.label || "Home",
      firstName: addr.firstName || "",
      lastName: addr.lastName || "",
      email: addr.email || "",
      street: addr.street || "",
      city: addr.city || "",
      state: addr.state || "",
      pinCode: addr.pinCode || "",
      country: addr.country || "India",
      phoneNumber: addr.phoneNumber || "",
      isDefault: Boolean(addr.isDefault),
    });
    setShowAddressForm(true);
  };

  const handleAddressChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") {
      setAddressForm((prev) => ({ ...prev, [name]: checked }));
      return;
    }
    if (name === "phoneNumber") {
      setAddressForm((prev) => ({ ...prev, phoneNumber: value.replace(/\D/g, "").slice(0, 10) }));
      return;
    }
    if (name === "pinCode") {
      setAddressForm((prev) => ({ ...prev, pinCode: value.replace(/\D/g, "").slice(0, 6) }));
      return;
    }
    setAddressForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const result = editingAddressId
        ? await axios.put(`/api/user/addresses/${editingAddressId}`, addressForm)
        : await axios.post("/api/user/addresses", addressForm);

      if (result.data?.user) {
        setUserData(result.data.user);
      }
      toast.success(result.data?.message || "Address saved");
      setShowAddressForm(false);
      setEditingAddressId(null);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save address");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      const result = await axios.delete(`/api/user/addresses/${addressId}`);
      if (result.data?.user) {
        setUserData(result.data.user);
      }
      toast.success("Address deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete address");
    }
  };

  const handleSetDefaultAddress = async (addressId) => {
    try {
      const result = await axios.patch(`/api/user/addresses/${addressId}/default`);
      if (result.data?.user) {
        setUserData(result.data.user);
      }
      toast.success("Default address updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update default address");
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setSavingPassword(true);
    try {
      const result = await axios.put("/api/user/change-password", {
        currentPassword,
        newPassword,
      });
      if (result.data?.user) {
        setUserData(result.data.user);
      }
      toast.success(result.data?.message || "Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update password");
    } finally {
      setSavingPassword(false);
    }
  };

  const savedAddresses = userData?.addresses || [];
  const memberSince = userData?.createdAt
    ? new Date(userData.createdAt).toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      })
    : "Member";
  const requiresCurrentPassword = userData?.hasSetPassword !== false;

  return (
    <div className="w-full min-h-screen bg-gradient-to-r from-[#141414] to-[#0c2025] text-white pt-24 pb-16 px-4">
      <div className="max-w-5xl mx-auto flex flex-col gap-8">
        {/* TITLE */}
        <div className="text-center">
          <Tittle text1={"MY"} text2={"ACCOUNT"} />
        </div>

        {/* PROFILE BANNER */}
        <div className="bg-[#ffffff08] border border-gray-700/80 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-full bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-2xl font-bold text-cyan-300 uppercase shrink-0">
              {userData?.name?.slice(0, 1) || "U"}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold">{userData?.name}</h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-600 text-cyan-300">
                  {userData?.authProvider === "google" ? "Google Account" : "Email Account"}
                </span>
              </div>
              <p className="text-gray-300 text-sm">{userData?.email}</p>
              <p className="text-gray-400 text-xs mt-1">Member since {memberSince}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="px-5 py-2 rounded-lg border border-red-500/50 text-red-400 hover:bg-red-500/15 text-sm font-medium transition cursor-pointer"
          >
            Logout
          </button>
        </div>

        {/* ACTIVITY STATS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            onClick={() => navigate("/order")}
            className="bg-[#ffffff08] border border-gray-700/80 hover:border-cyan-400/60 rounded-xl p-5 flex items-center justify-between cursor-pointer transition"
          >
            <div>
              <p className="text-gray-400 text-sm">Total Orders</p>
              <p className="text-2xl font-bold mt-1">{ordersLoading ? "..." : orders.length}</p>
            </div>
            <FaBoxOpen className="text-cyan-400 text-2xl" />
          </div>

          <div
            onClick={() => navigate("/wishlist")}
            className="bg-[#ffffff08] border border-gray-700/80 hover:border-pink-400/60 rounded-xl p-5 flex items-center justify-between cursor-pointer transition"
          >
            <div>
              <p className="text-gray-400 text-sm">Wishlist Items</p>
              <p className="text-2xl font-bold mt-1">{getWishlistCount()}</p>
            </div>
            <FaHeart className="text-pink-400 text-2xl" />
          </div>

          <div
            onClick={() => navigate("/cart")}
            className="bg-[#ffffff08] border border-gray-700/80 hover:border-emerald-400/60 rounded-xl p-5 flex items-center justify-between cursor-pointer transition"
          >
            <div>
              <p className="text-gray-400 text-sm">Cart Items</p>
              <p className="text-2xl font-bold mt-1">{getCartCount()}</p>
            </div>
            <FaShoppingCart className="text-emerald-400 text-2xl" />
          </div>
        </div>

        {/* TABS */}
        <div className="flex flex-wrap gap-2 border-b border-gray-700 pb-3">
          {[
            { id: "profile", label: "Profile Details", icon: FaUser },
            { id: "addresses", label: `Address Book (${savedAddresses.length})`, icon: FaMapMarkerAlt },
            { id: "security", label: "Security & Password", icon: FaLock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                  active
                    ? "bg-white text-black"
                    : "bg-[#ffffff0a] text-gray-300 hover:bg-[#ffffff15]"
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: PROFILE */}
        {activeTab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-[#ffffff08] border border-gray-700/80 rounded-2xl p-6 flex flex-col gap-5"
          >
            <h3 className="text-lg font-semibold">Personal Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-gray-300">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-gray-300">Phone Number (10 digits)</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label className="text-sm text-gray-300">Email Address</label>
                <input
                  type="email"
                  readOnly
                  value={userData?.email || ""}
                  className="h-11 px-4 rounded-lg bg-slate-900 border border-slate-700 text-gray-400 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 rounded-lg bg-cyan-400 text-black font-semibold hover:bg-cyan-300 transition cursor-pointer disabled:opacity-50"
              >
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: ADDRESS BOOK */}
        {activeTab === "addresses" && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Saved Delivery Addresses</h3>
              {!showAddressForm && (
                <button
                  type="button"
                  onClick={openNewAddressForm}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-400 text-black text-sm font-semibold hover:bg-cyan-300 transition cursor-pointer"
                >
                  <FaPlus size={12} />
                  <span>Add New Address</span>
                </button>
              )}
            </div>

            {showAddressForm && (
              <form
                onSubmit={handleSaveAddress}
                className="bg-[#ffffff0a] border border-cyan-500/40 rounded-2xl p-6 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-cyan-300">
                    {editingAddressId ? "Edit Address" : "Add Delivery Address"}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddressForm(false);
                      setEditingAddressId(null);
                    }}
                    className="text-sm text-gray-400 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="flex gap-2">
                  {["Home", "Work", "Other"].map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setAddressForm((prev) => ({ ...prev, label: lbl }))}
                      className={`px-3 py-1 text-xs rounded-full border cursor-pointer ${
                        addressForm.label === lbl
                          ? "bg-white text-black border-white font-semibold"
                          : "border-gray-600 text-gray-300"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    name="firstName"
                    placeholder="First Name"
                    required
                    minLength={2}
                    value={addressForm.firstName}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                  />
                  <input
                    type="text"
                    name="lastName"
                    placeholder="Last Name"
                    required
                    value={addressForm.lastName}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                  />
                  <input
                    type="email"
                    name="email"
                    placeholder="Email Address"
                    required
                    value={addressForm.email}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white sm:col-span-2"
                  />
                  <input
                    type="text"
                    name="street"
                    placeholder="House / Flat No., Street, Landmark"
                    required
                    minLength={5}
                    value={addressForm.street}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white sm:col-span-2"
                  />
                  <input
                    type="text"
                    name="city"
                    placeholder="City"
                    required
                    minLength={2}
                    value={addressForm.city}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                  />
                  <input
                    type="text"
                    name="state"
                    placeholder="State"
                    required
                    minLength={2}
                    value={addressForm.state}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    name="pinCode"
                    placeholder="6-digit PIN Code"
                    required
                    value={addressForm.pinCode}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                  />
                  <input
                    type="text"
                    name="country"
                    placeholder="Country"
                    required
                    minLength={2}
                    value={addressForm.country}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    name="phoneNumber"
                    placeholder="10-digit Mobile Number"
                    required
                    value={addressForm.phoneNumber}
                    onChange={handleAddressChange}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white sm:col-span-2"
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    name="isDefault"
                    checked={addressForm.isDefault}
                    onChange={handleAddressChange}
                    className="accent-cyan-400"
                  />
                  Set as default delivery address
                </label>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="px-6 py-2.5 rounded-lg bg-cyan-400 text-black font-semibold hover:bg-cyan-300 transition cursor-pointer disabled:opacity-50"
                  >
                    {savingAddress ? "Saving..." : editingAddressId ? "Update Address" : "Save Address"}
                  </button>
                </div>
              </form>
            )}

            {savedAddresses.length === 0 && !showAddressForm ? (
              <div className="bg-[#ffffff08] border border-gray-700/80 rounded-2xl p-8 text-center text-gray-400">
                No saved addresses yet. Add one for faster 1-click checkout.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedAddresses.map((addr) => (
                  <div
                    key={addr._id}
                    className={`bg-[#ffffff08] border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                      addr.isDefault ? "border-cyan-400/70" : "border-gray-700/80"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-cyan-300">
                          {addr.label || "Home"}
                        </span>
                        {addr.isDefault && (
                          <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
                            <FaCheckCircle /> Default
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-base pt-1">
                        {addr.firstName} {addr.lastName}
                      </p>
                      <p className="text-sm text-gray-300">{addr.street}</p>
                      <p className="text-sm text-gray-300">
                        {addr.city}, {addr.state} - {addr.pinCode}
                      </p>
                      <p className="text-sm text-gray-400">{addr.country}</p>
                      <p className="text-sm text-gray-300 pt-1">Phone: {addr.phoneNumber}</p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-gray-700/70 text-xs">
                      {!addr.isDefault ? (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr._id)}
                          className="text-cyan-400 hover:underline cursor-pointer"
                        >
                          Set as Default
                        </button>
                      ) : (
                        <span className="text-gray-500">Default checkout address</span>
                      )}

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditAddressForm(addr)}
                          className="flex items-center gap-1 text-gray-300 hover:text-white cursor-pointer"
                        >
                          <FaEdit /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr._id)}
                          className="flex items-center gap-1 text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          <FaTrash /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SECURITY */}
        {activeTab === "security" && (
          <form
            onSubmit={handleChangePassword}
            className="bg-[#ffffff08] border border-gray-700/80 rounded-2xl p-6 flex flex-col gap-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">
                  {requiresCurrentPassword ? "Change Password" : "Set Account Password"}
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  {requiresCurrentPassword
                    ? "Keep your account secure with a strong password (minimum 8 characters)."
                    : "You signed in with Google. You can optionally set a password to also log in with email."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="text-gray-400 hover:text-white cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPasswords ? <IoEye size={20} /> : <IoEyeOutline size={20} />}
              </button>
            </div>

            <div className="flex flex-col gap-4 max-w-md">
              {requiresCurrentPassword && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm text-gray-300">Current Password</label>
                  <input
                    type={showPasswords ? "text" : "password"}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-gray-300">New Password</label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm text-gray-300">Confirm New Password</label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-11 px-4 rounded-lg bg-slate-800 border border-slate-600 text-white"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={savingPassword}
                className="px-6 py-2.5 rounded-lg bg-cyan-400 text-black font-semibold hover:bg-cyan-300 transition cursor-pointer disabled:opacity-50"
              >
                {savingPassword
                  ? "Updating..."
                  : requiresCurrentPassword
                    ? "Update Password"
                    : "Set Password"}
              </button>
            </div>
          </form>
        )}

        {/* RECENT ORDERS PREVIEW */}
        <div className="bg-[#ffffff08] border border-gray-700/80 rounded-2xl p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Recent Orders</h3>
            <button
              type="button"
              onClick={() => navigate("/order")}
              className="text-sm text-cyan-400 hover:underline cursor-pointer"
            >
              View All Orders
            </button>
          </div>

          {ordersLoading ? (
            <p className="text-sm text-gray-400">Loading recent orders...</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-gray-400">You have not placed any orders yet.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {orders.slice(0, 3).map((order) => (
                <div
                  key={order._id}
                  onClick={() => navigate("/order")}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 rounded-xl bg-slate-900/70 border border-gray-700/70 hover:border-cyan-400/50 cursor-pointer transition"
                >
                  <div>
                    <p className="font-medium text-sm">
                      {order.items?.length || 0}{" "}
                      {order.items?.length === 1 ? "item" : "items"} •{" "}
                      {currency}
                      {order.amount}
                    </p>
                    <p className="text-xs text-gray-400">
                      {new Date(order.date).toDateString()} • {order.paymentMethod}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-gray-200">{order.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Account;
