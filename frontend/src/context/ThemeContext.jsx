import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext();

import { API_BASE_URL } from "../config/api";

const THEME_API_URL = `${API_BASE_URL}/api/auth/preferences/theme`;

// Theme Provider
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("resqmeal-theme");

    if (savedTheme) return savedTheme;

    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  // Apply theme globally
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Apply and store theme locally
  const setThemePreference = (preferredTheme) => {
    const newTheme = preferredTheme === "dark" ? "dark" : "light";

    setTheme(newTheme);
    localStorage.setItem("resqmeal-theme", newTheme);
  };

  // Save theme preference to MongoDB
  const toggleTheme = async () => {
    const newTheme = theme === "light" ? "dark" : "light";

    // Update interface immediately
    setThemePreference(newTheme);

    // Get logged-in user's token
    const token = sessionStorage.getItem("token");

    // Guests can use themes locally
    if (!token) return;

    try {
      const response = await fetch(THEME_API_URL, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          theme: newTheme,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save theme preference.");
      }

      console.log("Theme preference saved successfully:", newTheme);
    } catch (error) {
      console.error("Theme preference update failed:", error.message);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setThemePreference,
        isDark: theme === "dark",
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// Custom Theme Hook
export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}
