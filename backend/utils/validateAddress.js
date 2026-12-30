import validator from "validator";

/**
 * Validate and sanitize customer shipping address fields.
 */
export const validateAddress = (address) => {
  if (!address || typeof address !== "object") {
    return { error: "Shipping address is required" };
  }

  const firstName = String(address.firstName || "").trim();
  const lastName = String(address.lastName || "").trim();
  const email = String(address.email || "").trim().toLowerCase();
  const street = String(address.street || "").trim();
  const city = String(address.city || "").trim();
  const state = String(address.state || "").trim();
  const pinCode = String(address.pinCode || "").trim();
  const country = String(address.country || "").trim();
  const phoneNumber = String(address.phoneNumber || "").trim();

  if (firstName.length < 2) {
    return { error: "First name must be at least 2 characters" };
  }
  if (lastName.length < 1) {
    return { error: "Last name is required" };
  }
  if (!validator.isEmail(email)) {
    return { error: "Please provide a valid email address" };
  }
  if (street.length < 5) {
    return { error: "Street address must be at least 5 characters" };
  }
  if (city.length < 2) {
    return { error: "City name must be at least 2 characters" };
  }
  if (state.length < 2) {
    return { error: "State name must be at least 2 characters" };
  }
  if (!/^[1-9]\d{5}$/.test(pinCode)) {
    return { error: "Please provide a valid 6-digit PIN code" };
  }
  if (country.length < 2) {
    return { error: "Country name must be at least 2 characters" };
  }
  if (!/^[6-9]\d{9}$/.test(phoneNumber)) {
    return { error: "Please provide a valid 10-digit mobile number" };
  }

  return {
    sanitizedAddress: {
      firstName,
      lastName,
      email,
      street,
      city,
      state,
      pinCode,
      country,
      phoneNumber,
    },
  };
};
