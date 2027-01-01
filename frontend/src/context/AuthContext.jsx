// Purpose: Manages authentication state, token persistence, and current user hydration.
import React, { createContext, useState, useEffect, useContext } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { authService } from "../services";
import { errorText } from "../utils/errors";
import i18n from "../i18n";

export const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

const normalizeUser = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const {
    preferredMode,
    password,
    passwordHash,
    verificationToken,
    verificationExpiry,
    ...rest
  } = raw;
  return {
    ...rest,
    activeMode: rest.activeMode ?? preferredMode ?? null,
  };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const extractAuthData = (responseData) => {
    const token = responseData?.token || responseData?.data?.token;
    const userData =
      responseData?.data?.data ||
      responseData?.data ||
      responseData?.user ||
      null;
    return { token, userData: normalizeUser(userData) };
  };

  useEffect(() => {
    axios.defaults.withCredentials = true;
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (token) {
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      if (storedUser) {
        try {
          setUser(normalizeUser(JSON.parse(storedUser)));
        } catch {
          localStorage.removeItem("user");
        }
      }
      loadUser();
    } else {
      setLoading(false);
    }
  }, []);

  const loadUser = async () => {
    try {
      const response = await authService.getProfile();
      const inner = response?.data !== undefined ? response.data : response;
      const raw = inner?.data ?? inner;
      const profile = normalizeUser(raw);
      setUser(profile);
      if (profile) {
        localStorage.setItem("user", JSON.stringify(profile));
      }
    } catch (error) {
      console.error("Error loading user:", error);
      // Only the server can end a login. Without internet the person stays signed in.
      if (![401, 404].includes(error.response?.status)) return;
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      delete axios.defaults.headers.common["Authorization"];
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const responseData = await authService.login({ email, password });
      const { token, userData } = extractAuthData({ data: responseData });
      if (!token || !userData) {
        throw new Error("Invalid login response from server");
      }

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(userData));
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      setUser(userData);

      await loadUser();

      toast.success(i18n.t('auth.signedIn'));
      return { success: true, role: userData.role };
    } catch (error) {
      toast.error(errorText(error, 'auth.notSignedIn'));
      return { success: false, error };
    }
  };

  const googleLogin = async (code, redirectUri) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/google`,
        { code, redirect_uri: redirectUri },
        { withCredentials: true },
      );

      const { token, userData } = extractAuthData(response);

      if (!token || !userData) {
        throw new Error("Invalid Google login response");
      }

      // ✅ Store token + user
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(userData));

      // ✅ Set axios header
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;

      setUser(userData);

      await loadUser();

      toast.success(i18n.t('auth.signedIn'));
      return { success: true, role: userData.role };
    } catch (error) {
      toast.error(errorText(error, 'auth.googleFailed'));
      return { success: false, error };
    }
  };

  const register = async (userDataInput) => {
    try {
      const responseData = await authService.register({
        ...userDataInput,
        language: i18n.language, // the first email is in it
      });
      const { token, userData: newUser } = extractAuthData({
        data: responseData,
      });
      if (!token || !newUser) {
        throw new Error("Invalid registration response from server");
      }

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(newUser));
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      setUser(newUser);

      await loadUser();

      toast.success(i18n.t('auth.accountReady'));
      return { success: true, role: newUser.role };
    } catch (error) {
      toast.error(errorText(error, 'auth.notMade'));
      return { success: false, error };
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      authService.clearSession();
    }
    delete axios.defaults.headers.common["Authorization"];
    setUser(null);
    toast.success(i18n.t('auth.signedOut'));
  };

  const refreshUser = async () => {
    await loadUser();
  };

  const updateProfile = async (profileData) => {
    try {
      await authService.updateProfile(profileData);
      await loadUser();
      toast.success(i18n.t('profile.saved'));
      return { success: true };
    } catch (error) {
      toast.error(errorText(error, 'profile.notSaved'));
      return { success: false, error };
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    refreshUser,
    updateProfile,
    googleLogin,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
