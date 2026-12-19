import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext();

const THEME_API_URL = `${import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")}/api/auth/preferences/theme`;
const STORAGE_KEY = "resqmeal-theme";

const isTheme = (value) => value === "light" || value === "dark";

// The logged-in user's saved theme (from the login response), if there is one
const accountTheme = () => {
  try {
    const user = JSON.parse(sessionStorage.getItem("user") || "null");
    return isTheme(user?.preferences?.theme) ? user.preferences.theme : null;
  } catch {
    return null;
  }
};

// Keep the stored user object in step with the theme saved on the account
const updateStoredUser = (theme) => {
  try {
    const user = JSON.parse(sessionStorage.getItem("user") || "null");
    if (!user) return;
    user.preferences = { ...(user.preferences || {}), theme };
    sessionStorage.setItem("user", JSON.stringify(user));
  } catch {
    // Nothing to update
  }
};

// Save the theme to the logged-in user's account in MongoDB.
// Guests (no token) keep the theme in this browser only.
const saveThemeToAccount = async (theme) => {
  const token = sessionStorage.getItem("token");
  if (!token) return;

  try {
    const response = await fetch(THEME_API_URL, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ theme }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to save theme preference.");
    }

    updateStoredUser(theme);
    console.log("Theme preference saved to your account:", theme);
  } catch (error) {
    console.error("Theme preference update failed:", error.message);
  }
};

// Theme Provider
export function ThemeProvider({ children }) {
  // Logged-in user's saved theme → this browser's last choice → the device's theme (first visit)
  const [theme, setTheme] = useState(() => {
    const fromAccount = accountTheme();
    if (fromAccount) return fromAccount;

    const savedTheme = localStorage.getItem(STORAGE_KEY);
    if (isTheme(savedTheme)) return savedTheme;

    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  // Apply theme globally
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Apply a theme on screen and remember it in this browser
  const setThemePreference = (preferredTheme) => {
    const newTheme = preferredTheme === "dark" ? "dark" : "light";

    setTheme(newTheme);
    localStorage.setItem(STORAGE_KEY, newTheme);
  };

  // Toggle button: change the theme now, then save it to the account (if logged in)
  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";

    setThemePreference(newTheme);
    saveThemeToAccount(newTheme);
  };

  // After login: use the account's saved theme.
  // If the account has none yet, keep the current theme and save it to the account.
  const applyUserTheme = (user) => {
    const savedTheme = user?.preferences?.theme;

    if (isTheme(savedTheme)) {
      setThemePreference(savedTheme);
    } else {
      saveThemeToAccount(theme);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setThemePreference,
        applyUserTheme,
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
