// Shared pieces for the delivery pages (Module 2, Member-4)

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CircleCheck,
  CircleX,
  Clock,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  UserRound,
  X,
} from "lucide-react";
import {
  deliveryApi,
  formatTime,
  getCurrentUser,
  useAutoRefresh,
} from "./deliveryApi";

// Styles that match the rest of ResQMeal
export const cardStyle = `
  bg-[#FFFCF5] dark:bg-[#202923]
  border border-[#E8DDC9] dark:border-[#3D4A40]
  rounded-2xl shadow-sm
  transition-colors duration-300
`;

export const inputStyle = `
  w-full px-4 py-3 rounded-xl
  border border-[#DED3BF] dark:border-[#3D4A40]
  bg-white dark:bg-[#293A30]
  text-gray-700 dark:text-[#E0E6DF]
  placeholder:text-gray-400 dark:placeholder:text-[#A8B5A9]
  outline-none focus:ring-2 focus:ring-[#6B8F71]
`;

export const labelStyle =
  "block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2";

export const primaryButton = `
  inline-flex items-center justify-center gap-2
  px-5 py-3 rounded-xl font-semibold text-sm
  bg-[#237A45] text-white hover:bg-[#1B6237]
  disabled:opacity-60 disabled:cursor-not-allowed
  transition-colors duration-200
`;

export const secondaryButton = `
  inline-flex items-center justify-center gap-2
  px-4 py-2.5 rounded-xl font-semibold text-sm
  border border-[#DED3BF] dark:border-[#3D4A40]
  text-[#625E54] dark:text-[#E0E6DF]
  hover:bg-[#F3EBDD] dark:hover:bg-[#293A30]
  disabled:opacity-60 disabled:cursor-not-allowed
  transition-colors duration-200
`;

export const headingStyle = "text-[#237A45] dark:text-[#A5D6A7]";
export const textStyle = "text-[#625E54] dark:text-[#E0E6DF]";
export const mutedStyle = "text-[#7A756A] dark:text-[#A8B5A9]";

// A volunteer has accepted these and they aren't delivered yet
const IN_PROGRESS = ["assigned", "picked_up"];

// How long a success pop-up stays on screen
const TOAST_MS = 15000;

// When a delivery last moved to a new stage (location updates don't count)
const lastStageTime = (delivery) =>
  Math.max(
    ...[
      delivery.createdAt,
      delivery.acceptedAt,
      delivery.pickupVerifiedAt,
      delivery.handoverVerifiedAt,
      delivery.cancelledAt,
    ].map((time) => (time ? new Date(time).getTime() : 0)),
  );

// "Delivery done" pop-up in the top-right corner: closes itself after 15 seconds
// (the timer pauses while the mouse is over it or you're on another tab), or with the X button
function SuccessToast({ text, food: knownFood = "" }) {
  const [left, setLeft] = useState(TOAST_MS);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState(true);
  const [foundFood, setFoundFood] = useState("");
  const food = knownFood || foundFood;
  const done = !open || left <= 0;

  // Which food is this about? The delivery that changed stage most recently
  // (skipped when the food is already known)
  useEffect(() => {
    if (knownFood) return undefined;
    let stopped = false;

    const findFood = async () => {
      try {
        const data = await deliveryApi("/mine");
        const latest = (data.data || []).reduce(
          (best, delivery) =>
            !best || lastStageTime(delivery) > lastStageTime(best)
              ? delivery
              : best,
          null,
        );
        if (
          !stopped &&
          latest &&
          Date.now() - lastStageTime(latest) < 10 * 60 * 1000
        ) {
          setFoundFood(latest.foodName || "");
        }
      } catch {
        // The message still shows, just without the food name
      }
    };

    findFood();
    return () => {
      stopped = true;
    };
  }, [knownFood]);

  useEffect(() => {
    if (done || paused) return undefined;
    // The clock doesn't run while this tab is hidden
    const timer = setInterval(
      () => setLeft((ms) => (document.hidden ? ms : Math.max(0, ms - 100))),
      100,
    );
    return () => clearInterval(timer);
  }, [done, paused]);

  if (done) return null;

  // "Handover confirmed. Delivery complete!" → "Handover confirmed: Chicken Biryani" + "Delivery complete!"
  const [first, ...rest] = text.split(/(?<=[.!])\s+/);
  const title = food ? `${first.replace(/[.!]$/, "")}: ${food}` : first;
  const detail = rest.join(" ");

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="fixed z-[60] top-24 right-4 left-4 sm:left-auto sm:w-96 animate-pop-in"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#CFE3D3] dark:border-[#3D4A40] bg-[#FFFCF5] dark:bg-[#202923] shadow-xl p-4 pr-11 flex items-start gap-3">
        <span className="animate-check-pop w-10 h-10 shrink-0 rounded-full bg-[#237A45] text-white flex items-center justify-center">
          <Check size={20} strokeWidth={3} aria-hidden="true" />
        </span>

        <div className="min-w-0 pt-0.5">
          <p className="font-bold text-[#211F1B] dark:text-[#F0F3EE]">
            {title}
          </p>
          {detail && <p className={`mt-0.5 text-sm ${mutedStyle}`}>{detail}</p>}
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute top-3 right-3 p-1 rounded-lg text-[#7A756A] dark:text-[#A8B5A9] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] transition-colors cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>

        {/* Time left before it closes */}
        <div
          className="absolute bottom-0 left-0 h-1 bg-[#237A45] dark:bg-[#A5D6A7]"
          style={{ width: `${(left / TOAST_MS) * 100}%` }}
        />
      </div>
    </div>
  );
}

const STAGE_TEXT = {
  volunteer: {
    assigned: "Go to the pickup",
    picked_up: "Take it to the drop-off",
  },
  other: {
    assigned: "Volunteer is on the way to the pickup",
    picked_up: "Volunteer is taking it to the NGO",
  },
};

// Pop-up for the donor and NGO when a delivery is done.
// (The volunteer already gets one when they confirm the handover.)
const DONE_POPUP = {
  donor: "Handover confirmed. The NGO has received your food!",
  ngo: "Handover confirmed. Delivery complete!",
};

// Each delivery's status from the last check, kept for this tab
// (so changing pages doesn't lose it)
const readSeen = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
};

const saveSeen = (key, seen) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(seen));
  } catch {
    // Storage is full or blocked: the pop-ups just won't show
  }
};

// Top-right badge on the delivery pages: shows when a delivery is on its way.
// Volunteers also see why new requests are hidden (one delivery at a time).
// Donors and NGOs also get a pop-up when a delivery is done.
export function ActiveDeliveryBadge({ refreshKey = 0 }) {
  const [inProgress, setInProgress] = useState([]);
  const [popup, setPopup] = useState(null);
  const user = getCurrentUser();
  const role = user?.role;
  const userId = user?.id || user?._id || "";
  const isVolunteer = role === "volunteer";

  const load = useCallback(async () => {
    try {
      const data = await deliveryApi("/mine");
      const list = data.data || [];
      setInProgress(
        list.filter((delivery) => IN_PROGRESS.includes(delivery.status)),
      );

      // Donor and NGO: was anything delivered since the last check?
      const message = DONE_POPUP[role];
      if (!message) return;

      const key = `deliveryStages:${userId}`;
      const before = readSeen(key);
      const now = Object.fromEntries(
        list.map((delivery) => [delivery._id, delivery.status]),
      );
      saveSeen(key, now);

      // First check in this tab: nothing to compare with yet
      if (!before) return;

      const justDelivered = list
        .filter(
          (delivery) =>
            delivery.status === "delivered" &&
            before[delivery._id] !== "delivered",
        )
        .sort((a, b) => lastStageTime(b) - lastStageTime(a));

      if (justDelivered.length > 0) {
        const latest = justDelivered[0];
        setPopup({ key: latest._id, text: message, food: latest.foodName });
      }
    } catch {
      // Not logged in or the server is offline: just hide the badge
    }
  }, [role, userId]);

  // Load now, and again whenever the Refresh button is pressed
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load, refreshKey]);

  useAutoRefresh(load);

  const first = inProgress[0];
  const stage =
    first && STAGE_TEXT[isVolunteer ? "volunteer" : "other"][first.status];

  return (
    <>
      {popup && (
        <SuccessToast key={popup.key} text={popup.text} food={popup.food} />
      )}

      {first && (
        <div
          role="status"
          className="inline-flex items-start gap-2.5 px-4 py-2.5 rounded-xl border border-[#E9D6A3] dark:border-[#5E5130] bg-[#FBF1D6] dark:bg-[#3B3420]"
        >
          <span
            className="relative flex w-2.5 h-2.5 mt-1.5 shrink-0"
            aria-hidden="true"
          >
            <span className="absolute inline-flex w-full h-full rounded-full bg-[#C99A2E] dark:bg-[#E6C36A] opacity-75 animate-ping" />
            <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-[#C99A2E] dark:bg-[#E6C36A]" />
          </span>
          <span className="text-sm">
            <span className="block font-semibold text-[#8A6500] dark:text-[#E6C36A]">
              {inProgress.length === 1
                ? `Delivery in progress: ${first.foodName}`
                : `${inProgress.length} deliveries in progress`}
            </span>
            <span className="block text-xs text-[#9C7F3C] dark:text-[#CDB98A]">
              {inProgress.length === 1
                ? stage
                : inProgress.map((delivery) => delivery.foodName).join(", ")}
              {isVolunteer && " · Finish it to see new requests"}
            </span>
          </span>
        </div>
      )}
    </>
  );
}

// Page title, with the delivery-in-progress badge and a refresh button on the right
export function PageHeader({ title, subtitle, onRefresh, refreshing }) {
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [badgeKey, setBadgeKey] = useState(0);

  // Reload the page's data and the badge, and show that it happened
  const handleRefresh = async () => {
    setBusy(true);
    setUpdated(false);
    setBadgeKey((key) => key + 1);
    const started = Date.now();

    try {
      await onRefresh();
    } finally {
      // Keep the spinner visible for a moment, so the click feels responsive
      const wait = Math.max(0, 600 - (Date.now() - started));
      setTimeout(() => {
        setBusy(false);
        setUpdated(true);
      }, wait);
    }
  };

  // "Updated" goes back to "Refresh" after 3 seconds
  useEffect(() => {
    if (!updated) return undefined;
    const timer = setTimeout(() => setUpdated(false), 3000);
    return () => clearTimeout(timer);
  }, [updated]);

  const spinning = busy || refreshing;

  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div>
        <h1 className={`text-2xl sm:text-3xl font-bold ${headingStyle}`}>
          {title}
        </h1>
        <p className={`mt-2 ${mutedStyle}`}>{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        <ActiveDeliveryBadge refreshKey={badgeKey} />

        {onRefresh && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={spinning}
            className={secondaryButton}
          >
            {updated && !spinning ? (
              <Check
                size={16}
                className="text-[#237A45] dark:text-[#A5D6A7]"
                aria-hidden="true"
              />
            ) : (
              <RefreshCw
                size={16}
                className={spinning ? "animate-spin" : ""}
                aria-hidden="true"
              />
            )}
            {spinning ? "Refreshing..." : updated ? "Updated" : "Refresh"}
          </button>
        )}
      </div>
    </div>
  );
}

// Messages: "Handover confirmed" (delivery done) pops up;
// everything else stays in a green or red box where it happened
export function Notice({ type = "success", text }) {
  if (!text) return null;

  if (type !== "error" && text.startsWith("Handover confirmed")) {
    return <SuccessToast key={text} text={text} />;
  }

  const styles =
    type === "error"
      ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300"
      : "bg-green-50 border-green-200 text-green-800 dark:bg-green-950/40 dark:border-green-900 dark:text-green-300";

  const Icon = type === "error" ? CircleX : CircleCheck;

  return (
    <div
      className={`flex items-start gap-3 border rounded-xl px-4 py-3 text-sm ${styles}`}
    >
      <Icon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

// Status pill
const STATUS = {
  requested: {
    label: "Requested",
    style:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  },
  assigned: {
    label: "Volunteer assigned",
    style: "bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300",
  },
  picked_up: {
    label: "Picked up",
    style:
      "bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300",
  },
  delivered: {
    label: "Delivered",
    style:
      "bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300",
  },
  cancelled: {
    label: "Cancelled",
    style: "bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  },
};

export function StatusBadge({ status }) {
  const item = STATUS[status] || STATUS.requested;

  return (
    <span
      className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${item.style}`}
    >
      {item.label}
    </span>
  );
}

// Requested → Assigned → Picked up → Delivered
const STEPS = [
  { key: "requested", label: "Requested" },
  { key: "assigned", label: "Assigned" },
  { key: "picked_up", label: "Picked up" },
  { key: "delivered", label: "Delivered" },
];

export function StatusSteps({ status }) {
  if (status === "cancelled") {
    return (
      <p className={`text-sm ${mutedStyle}`}>
        This pickup request was cancelled.
      </p>
    );
  }

  const current = STEPS.findIndex((step) => step.key === status);

  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((step, index) => {
        const done = index <= current;

        return (
          <li key={step.key} className="flex items-center gap-2 flex-1 min-w-0">
            <span
              className={`
                flex items-center justify-center w-7 h-7 rounded-full shrink-0 text-xs font-bold
                ${done ? "bg-[#237A45] text-white" : "bg-[#E8DDC9] dark:bg-[#3D4A40] text-[#7A756A] dark:text-[#A8B5A9]"}
              `}
            >
              {done ? (
                <Check size={14} strokeWidth={3} aria-hidden="true" />
              ) : (
                index + 1
              )}
            </span>
            <span
              className={`text-xs font-semibold truncate ${done ? headingStyle : mutedStyle}`}
            >
              {step.label}
            </span>
            {index < STEPS.length - 1 && (
              <span
                className={`hidden sm:block h-0.5 flex-1 rounded ${
                  index < current
                    ? "bg-[#237A45]"
                    : "bg-[#E8DDC9] dark:bg-[#3D4A40]"
                }`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Food, places, time and people for one delivery
export function DeliveryInfo({ delivery, showContacts = false }) {
  const person = (label, user) =>
    user && (
      <p className={`flex items-center gap-2 text-sm ${textStyle}`}>
        <UserRound size={15} className={mutedStyle} aria-hidden="true" />
        <span className={mutedStyle}>{label}:</span>
        <span className="font-semibold">{user.name}</span>
        {showContacts && user.phone && (
          <a
            href={`tel:${user.phone}`}
            className={`inline-flex items-center gap-1 ${headingStyle} hover:underline`}
          >
            <Phone size={13} aria-hidden="true" />
            {user.phone}
          </a>
        )}
      </p>
    );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className={`text-lg font-bold ${textStyle}`}>
          {delivery.foodName}
        </h3>
        <span className={`text-sm ${mutedStyle}`}>
          {delivery.servings} servings · {delivery.quantityKg} kg ·{" "}
          {delivery.foodType === "non-veg" ? "Non-veg" : "Veg"}
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-2">
        <p className={`flex items-start gap-2 text-sm ${textStyle}`}>
          <MapPin
            size={15}
            className="text-[#237A45] dark:text-[#A5D6A7] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            <span className={mutedStyle}>Pickup: </span>
            {delivery.pickupAddress}
            {delivery.pickupArea && (
              <span className={mutedStyle}> ({delivery.pickupArea})</span>
            )}
          </span>
        </p>

        {delivery.dropoffAddress && (
          <p className={`flex items-start gap-2 text-sm ${textStyle}`}>
            <Navigation
              size={15}
              className="text-[#237A45] dark:text-[#A5D6A7] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              <span className={mutedStyle}>Drop-off: </span>
              {delivery.dropoffAddress}
            </span>
          </p>
        )}

        <p className={`flex items-center gap-2 text-sm ${textStyle}`}>
          <Clock size={15} className={mutedStyle} aria-hidden="true" />
          <span className={mutedStyle}>Pick up before:</span>
          {formatTime(delivery.pickupDeadline)}
        </p>
      </div>

      <div className="space-y-1.5">
        {person("Donor", delivery.donor)}
        {person("NGO", delivery.ngo)}
        {person("Volunteer", delivery.volunteer)}
      </div>
    </div>
  );
}

// Big 6-digit code for the donor or NGO to show the volunteer
export function CodeBox({ label, code, expiresAt }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-[#237A45] dark:border-[#A5D6A7] bg-green-50 dark:bg-green-950/30 p-4 text-center">
      <p
        className={`flex items-center justify-center gap-2 text-sm font-semibold ${headingStyle}`}
      >
        <KeyRound size={16} aria-hidden="true" />
        {label}
      </p>
      <p className="mt-2 text-4xl font-extrabold tracking-[0.3em] text-[#1B6237] dark:text-[#C8E6C9]">
        {code}
      </p>
      <p className={`mt-2 text-xs ${mutedStyle}`}>
        Show this to the volunteer. Valid until {formatTime(expiresAt)}.
      </p>
    </div>
  );
}

// Shown when a list is empty
export function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className={`${cardStyle} p-8 text-center`}>
      {Icon && (
        <Icon
          size={36}
          className="mx-auto text-[#A49A87] dark:text-[#758579]"
          aria-hidden="true"
        />
      )}
      <p className={`mt-3 font-semibold ${textStyle}`}>{title}</p>
      {text && <p className={`mt-1 text-sm ${mutedStyle}`}>{text}</p>}
    </div>
  );
}
