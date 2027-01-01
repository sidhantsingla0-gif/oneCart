/* eslint-disable react-refresh/only-export-components */
import axios, { clearAuthToken, getAuthToken } from "../config/axios";
import React, { createContext, useCallback, useEffect, useState } from "react";

export const userDataContext = createContext();

function UserContext({ children }) {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  const getCurrentUser = useCallback(async (retryCount = 0) => {
    try {
      const result = await axios.get("/api/user/getCurrentUser");
      setUserData(result.data?.user ?? null);
      setLoading(false);
    } catch (error) {
      if (error.response?.status === 401) {
        clearAuthToken();
        setUserData(null);
        setLoading(false);
        return;
      }

      // Retry once if Render backend is waking up from a cold start and user has a saved token
      if (!error.response && retryCount < 1 && getAuthToken()) {
        setTimeout(() => {
          getCurrentUser(retryCount + 1);
        }, 2000);
        return;
      }

      console.error("User fetch error:", error.message);
      setUserData(null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getCurrentUser();
  }, [getCurrentUser]);

  const value = {
    userData,
    setUserData,
    getCurrentUser,
    loading,
  };

  return (
    <userDataContext.Provider value={value}>
      {children}
    </userDataContext.Provider>
  );
}

export default UserContext;
