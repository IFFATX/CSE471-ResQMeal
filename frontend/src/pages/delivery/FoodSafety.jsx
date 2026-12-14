// Food safety check (Member-4): each open request shows whether the food will still
// be safe when it reaches the NGO. A risky one needs a tick before the volunteer can accept it.

import { useState } from "react";
import {
  Hand,
  ShieldCheck,
  ShieldExclamationPoint,
  ShieldQuestionMark,
  TriangleExclamationPoint,
} from "lucide-react";
import { formatTime } from "./deliveryApi";
import { DeliveryInfo, cardStyle, primaryButton } from "./DeliveryParts";

const LEVELS = {
  safe: {
    label: "Safe",
    Icon: ShieldCheck,
    box: "bg-green-50 border-green-200 text-green-900 dark:bg-green-950/40 dark:border-green-900 dark:text-green-200",
  },
  caution: {
    label: "Caution",
    Icon: TriangleExclamationPoint,
    box: "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200",
  },
  risky: {
    label: "Risky",
    Icon: ShieldExclamationPoint,
    box: "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-900 dark:text-red-200",
  },
  unknown: {
    label: "Not checked",
    Icon: ShieldQuestionMark,
    box: "bg-gray-50 border-gray-200 text-gray-800 dark:bg-gray-900/40 dark:border-gray-700 dark:text-gray-200",
  },
};

// The coloured safety box
function SafetyCheck({ safety }) {
  const level = LEVELS[safety?.level] ? safety.level : "unknown";
  const { label, Icon, box } = LEVELS[level];

  return (
    <div className={`rounded-xl border p-4 space-y-1 ${box}`}>
      <p className="flex items-center gap-2 text-sm font-bold">
        <Icon size={18} aria-hidden="true" />
        Food safety: {label}
      </p>

      <p className="text-sm">
        {safety?.message || "No safety information for this request."}
      </p>

      {safety?.foodGroupLabel && (
        <p className="text-xs opacity-80">
          {safety.foodGroupLabel} · cooked {formatTime(safety.cookedAt)} ·{" "}
          {safety.storageLabel}
          {safety.travelMinutes != null &&
            ` · about ${safety.travelMinutes} min to deliver${safety.vehicleLabel ? ` by ${safety.vehicleLabel}` : ""}`}
          {safety.travelMinutes != null &&
            !safety.dropoffIncluded &&
            " (to the pickup only)"}
          {safety.safeUntil && ` · safe until ${formatTime(safety.safeUntil)}`}
        </p>
      )}
    </div>
  );
}

// One open request on the volunteer's page
export default function OpenRequestCard({ request, busy, onAccept }) {
  const [understood, setUnderstood] = useState(false);
  const risky = request.safety?.level === "risky";

  return (
    <article className={`${cardStyle} p-6 space-y-4`}>
      <DeliveryInfo delivery={request} />

      <SafetyCheck safety={request.safety} />

      {risky && (
        <label className="flex items-start gap-2 text-sm text-red-800 dark:text-red-300">
          <input
            type="checkbox"
            checked={understood}
            onChange={(e) => setUnderstood(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-red-600"
          />
          I understand this food may not be safe when it arrives, and I'll check
          it with the donor and NGO.
        </label>
      )}

      <button
        type="button"
        onClick={() => onAccept(request._id)}
        disabled={busy || (risky && !understood)}
        className={primaryButton}
      >
        <Hand size={18} aria-hidden="true" />
        {risky ? "Accept anyway" : "Accept delivery"}
      </button>
    </article>
  );
}
