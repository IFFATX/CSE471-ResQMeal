// Talks to the delivery backend (Module 2, Member-4), plus small helpers

import { useEffect, useRef } from "react";

const API_URL = `${import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")}/api/deliveries`;

// The logged-in user saved by Login.jsx
export const getCurrentUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("user")) || null;
  } catch {
    return null;
  }
};

// Send a request with the login token and return the JSON response
export const deliveryApi = async (path, { method = "GET", body } = {}) => {
  const token = sessionStorage.getItem("token");

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
};

// "8 Dec, 18:00"
export const formatTime = (value) => {
  if (!value) return "";
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// Run a function every few seconds, so other people's actions show up
export const useAutoRefresh = (callback, ms = 8000) => {
  const saved = useRef(callback);

  useEffect(() => {
    saved.current = callback;
  }, [callback]);

  useEffect(() => {
    const timer = setInterval(() => saved.current(), ms);
    return () => clearInterval(timer);
  }, [ms]);
};
