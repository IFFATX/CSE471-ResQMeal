// Live tracking, volunteer side (Member-4): shares the browser's location with
// the server every few seconds, only while the volunteer has an active delivery

import { useEffect, useState } from "react";
import { deliveryApi } from "./deliveryApi";

const SEND_EVERY_MS = 10000;

const OFF = { state: "off", lastSent: null, message: "" };

export const useShareLocation = (deliveryId) => {
  const [status, setStatus] = useState({
    state: "starting",
    lastSent: null,
    message: "",
  });

  useEffect(() => {
    if (!deliveryId) return undefined;

    if (!navigator.geolocation) {
      const timer = setTimeout(() => {
        setStatus({
          state: "error",
          lastSent: null,
          message: "This browser can't share its location.",
        });
      }, 0);
      return () => clearTimeout(timer);
    }

    let latest = null;
    let sending = false;
    let stopped = false;

    const send = async () => {
      if (!latest || sending) return;
      sending = true;

      try {
        await deliveryApi(`/${deliveryId}/location`, {
          method: "PUT",
          body: {
            lat: latest.coords.latitude,
            lng: latest.coords.longitude,
            accuracy: latest.coords.accuracy,
          },
        });
        if (!stopped)
          setStatus({ state: "sharing", lastSent: new Date(), message: "" });
      } catch (error) {
        if (!stopped)
          setStatus({ state: "error", lastSent: null, message: error.message });
      } finally {
        sending = false;
      }
    };

    // The browser calls this whenever the location changes
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const first = latest === null;
        latest = position;
        if (first) send();
      },
      (error) => {
        if (stopped) return;
        const blocked = error.code === 1;
        setStatus({
          state: blocked ? "blocked" : "error",
          lastSent: null,
          message: blocked
            ? "Location access is blocked. Allow it for this site in the browser, then refresh the page, so the donor and NGO can follow you."
            : "Couldn't get your location. Make sure location is turned on.",
        });
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );

    // Keep sending the latest location, even when standing still
    const timer = setInterval(send, SEND_EVERY_MS);

    return () => {
      stopped = true;
      navigator.geolocation.clearWatch(watchId);
      clearInterval(timer);
    };
  }, [deliveryId]);

  return deliveryId ? status : OFF;
};
