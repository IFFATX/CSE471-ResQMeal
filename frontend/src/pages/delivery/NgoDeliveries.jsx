// NGO view: send confirmed claims for pickup, follow deliveries, show the handover code

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  Clock,
  KeyRound,
  MapPin,
  PackageCheck,
  Truck,
  UserRound,
} from "lucide-react";
import { deliveryApi, formatTime, useAutoRefresh } from "./deliveryApi";
import TrackVolunteer from "./LiveTracking";
import {
  CodeBox,
  DeliveryInfo,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
  StatusSteps,
  cardStyle,
  headingStyle,
  inputStyle,
  labelStyle,
  mutedStyle,
  primaryButton,
  secondaryButton,
  textStyle,
} from "./DeliveryParts";

// Date → "2026-12-08T18:00" for a datetime-local input
const toLocalInput = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
};

// One confirmed claim, with the few details the NGO adds before requesting the pickup
function ClaimPickupCard({ claim, dropoffAddress, onRequested, onError }) {
  const [pickupArea, setPickupArea] = useState(claim.suggestedArea || "");
  const [quantityKg, setQuantityKg] = useState(
    String(Math.max(0.1, Math.round(claim.servings * 0.3 * 10) / 10)),
  );
  const [deadline, setDeadline] = useState(() =>
    toLocalInput(new Date(Date.now() + 3 * 60 * 60 * 1000)),
  );
  const [cookedAt, setCookedAt] = useState(() =>
    toLocalInput(claim.postedAt ? new Date(claim.postedAt) : new Date()),
  );
  const [storage, setStorage] = useState("room");
  const [sending, setSending] = useState(false);

  const handleRequest = async (e) => {
    e.preventDefault();
    setSending(true);

    try {
      const data = await deliveryApi("/request", {
        method: "POST",
        body: {
          claimId: claim.claimId,
          pickupArea,
          quantityKg: Number(quantityKg),
          dropoffAddress,
          pickupDeadline: claim.pickupDeadline
            ? undefined
            : new Date(deadline).toISOString(),
          cookedAt: new Date(cookedAt).toISOString(),
          storageCondition: storage,
        },
      });
      onRequested(data.message);
    } catch (error) {
      onError(error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <article className={`${cardStyle} p-6 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className={`text-lg font-bold ${textStyle}`}>{claim.foodName}</h3>
          <span className={`text-sm ${mutedStyle}`}>
            {claim.servings} servings ·{" "}
            {claim.foodType === "non-veg" ? "Non-veg" : "Veg"}
          </span>
        </div>
        <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300">
          Claim confirmed · {claim.claimReference}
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
            {claim.pickupAddress || "No address on the listing"}
          </span>
        </p>
        <p className={`flex items-center gap-2 text-sm ${textStyle}`}>
          <UserRound size={15} className={mutedStyle} aria-hidden="true" />
          <span className={mutedStyle}>Donor:</span>
          <span className="font-semibold">{claim.donorName}</span>
        </p>
        <p className={`flex items-center gap-2 text-sm ${textStyle}`}>
          <Clock size={15} className={mutedStyle} aria-hidden="true" />
          <span className={mutedStyle}>Pick up before:</span>
          {claim.pickupDeadline
            ? formatTime(claim.pickupDeadline)
            : claim.pickupWindowText || "Not set on the listing"}
        </p>
      </div>

      {!claim.donorLinked ? (
        <p className={`text-sm ${mutedStyle}`}>
          This listing isn't linked to a donor account, so the donor can't
          confirm the pickup with a code.
        </p>
      ) : (
        <form
          onSubmit={handleRequest}
          className="grid sm:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label className={labelStyle} htmlFor={`area-${claim.claimId}`}>
              Pickup area (optional)
            </label>
            <input
              id={`area-${claim.claimId}`}
              value={pickupArea}
              onChange={(e) => setPickupArea(e.target.value)}
              placeholder="Dhanmondi"
              className={inputStyle}
            />
          </div>

          <div>
            <label className={labelStyle} htmlFor={`kg-${claim.claimId}`}>
              Approx. weight (kg)
            </label>
            <input
              id={`kg-${claim.claimId}`}
              type="number"
              min="0.1"
              step="0.1"
              value={quantityKg}
              onChange={(e) => setQuantityKg(e.target.value)}
              className={inputStyle}
              required
            />
          </div>

          <div>
            <label className={labelStyle} htmlFor={`cooked-${claim.claimId}`}>
              Cooked or prepared at
            </label>
            <input
              id={`cooked-${claim.claimId}`}
              type="datetime-local"
              value={cookedAt}
              onChange={(e) => setCookedAt(e.target.value)}
              className={inputStyle}
              required
            />
          </div>

          <div>
            <label className={labelStyle} htmlFor={`storage-${claim.claimId}`}>
              How is it stored?
            </label>
            <select
              id={`storage-${claim.claimId}`}
              value={storage}
              onChange={(e) => setStorage(e.target.value)}
              className={inputStyle}
            >
              <option value="room">Room temperature</option>
              <option value="hot">Kept hot (above 60°C)</option>
              <option value="cold">Refrigerated (below 5°C)</option>
            </select>
          </div>

          {!claim.pickupDeadline && (
            <div>
              <label
                className={labelStyle}
                htmlFor={`deadline-${claim.claimId}`}
              >
                Pick up before
              </label>
              <input
                id={`deadline-${claim.claimId}`}
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={inputStyle}
                required
              />
            </div>
          )}

          <div
            className={claim.pickupDeadline ? "sm:col-span-1" : "sm:col-span-3"}
          >
            <button type="submit" disabled={sending} className={primaryButton}>
              <Truck size={18} aria-hidden="true" />
              {sending ? "Requesting..." : "Request pickup"}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

function NgoDeliveries() {
  const [claims, setClaims] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [codes, setCodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState({ type: "success", text: "" });

  const loadAll = useCallback(async () => {
    try {
      const [claimsData, mineData] = await Promise.all([
        deliveryApi("/ready-claims"),
        deliveryApi("/mine"),
      ]);
      setClaims(claimsData.data || []);
      setDeliveries(mineData.data || []);
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadAll, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  useAutoRefresh(loadAll);

  const handleRequested = (message) => {
    setNotice({ type: "success", text: message });
    loadAll();
  };

  const handleError = (message) => {
    setNotice({ type: "error", text: message });
    loadAll();
  };

  const cancelRequest = async (id) => {
    setBusyId(id);
    try {
      const data = await deliveryApi(`/${id}/cancel`, { method: "PUT" });
      setNotice({ type: "success", text: data.message });
      loadAll();
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusyId(null);
    }
  };

  const showHandoverCode = async (id) => {
    setBusyId(id);
    try {
      const data = await deliveryApi(`/${id}/handover-code`, {
        method: "POST",
      });
      setCodes((prev) => ({ ...prev, [id]: data.data }));
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Deliveries"
        subtitle="Send your confirmed claims for pickup, and follow each delivery until it reaches you."
        onRefresh={loadAll}
      />

      <Notice type={notice.type} text={notice.text} />

      {/* Confirmed claims ready for pickup */}
      <section className="space-y-4">
        <div>
          <h2
            className={`flex items-center gap-2 text-xl font-bold ${headingStyle}`}
          >
            <Truck size={22} aria-hidden="true" />
            Ready for pickup
          </h2>
          <p className={`mt-1 text-sm ${mutedStyle}`}>
            Claims the donor has confirmed. Request a pickup and volunteers in
            that area will see it. The first one to accept gets it.
          </p>
        </div>

        <div className={`${cardStyle} p-5`}>
          <label className={labelStyle} htmlFor="dropoffAddress">
            Drop-off address (your NGO)
          </label>
          <input
            id="dropoffAddress"
            value={dropoffAddress}
            onChange={(e) => setDropoffAddress(e.target.value)}
            placeholder="Hope Foundation Shelter, Road 11, Mohammadpur, Dhaka"
            className={inputStyle}
          />
        </div>

        {loading ? (
          <p className={mutedStyle}>Loading...</p>
        ) : claims.length === 0 ? (
          <div className={`${cardStyle} p-8 text-center`}>
            <PackageCheck
              size={36}
              className="mx-auto text-[#A49A87] dark:text-[#758579]"
              aria-hidden="true"
            />
            <p className={`mt-3 font-semibold ${textStyle}`}>
              No confirmed claims waiting for pickup
            </p>
            <p className={`mt-1 text-sm ${mutedStyle}`}>
              Claim food in Explore Food. When the donor confirms your claim, it
              appears here.
            </p>
            <Link
              to="/dashboard/food"
              className={`inline-block mt-4 font-semibold ${headingStyle} hover:underline`}
            >
              Go to Explore Food →
            </Link>
          </div>
        ) : (
          claims.map((claim) => (
            <ClaimPickupCard
              key={claim.claimId}
              claim={claim}
              dropoffAddress={dropoffAddress}
              onRequested={handleRequested}
              onError={handleError}
            />
          ))
        )}
      </section>

      {/* My deliveries */}
      <section className="space-y-4">
        <h2 className={`text-xl font-bold ${headingStyle}`}>My deliveries</h2>

        {loading ? (
          <p className={mutedStyle}>Loading...</p>
        ) : deliveries.length === 0 ? (
          <EmptyState
            icon={PackageCheck}
            title="No deliveries yet"
            text="Requested pickups will appear here."
          />
        ) : (
          deliveries.map((delivery) => (
            <article
              key={delivery._id}
              className={`${cardStyle} p-6 space-y-5`}
            >
              <div className="flex items-center justify-between gap-3">
                <StatusBadge status={delivery.status} />
                <span className={`text-xs ${mutedStyle}`}>
                  Requested {formatTime(delivery.createdAt)}
                </span>
              </div>

              <StatusSteps status={delivery.status} />
              <DeliveryInfo delivery={delivery} showContacts />
              <TrackVolunteer delivery={delivery} />

              {delivery.status === "requested" && (
                <div className="flex flex-wrap items-center gap-3">
                  <p className={`text-sm ${mutedStyle}`}>
                    Waiting for a volunteer to accept.
                  </p>
                  <button
                    type="button"
                    onClick={() => cancelRequest(delivery._id)}
                    disabled={busyId === delivery._id}
                    className={secondaryButton}
                  >
                    <Ban size={16} aria-hidden="true" />
                    Cancel request
                  </button>
                </div>
              )}

              {delivery.status === "assigned" && (
                <p className={`text-sm ${mutedStyle}`}>
                  The volunteer is on the way to collect the food from the
                  donor.
                </p>
              )}

              {delivery.status === "picked_up" &&
                (codes[delivery._id] ? (
                  <CodeBox
                    label="Handover code"
                    code={codes[delivery._id].otp}
                    expiresAt={codes[delivery._id].expiresAt}
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className={`text-sm ${mutedStyle}`}>
                      The food is on its way to you. When it arrives, show the
                      volunteer a handover code.
                    </p>
                    <button
                      type="button"
                      onClick={() => showHandoverCode(delivery._id)}
                      disabled={busyId === delivery._id}
                      className={primaryButton}
                    >
                      <KeyRound size={16} aria-hidden="true" />
                      Show handover code
                    </button>
                  </div>
                ))}

              {delivery.status === "delivered" && (
                <p className={`text-sm font-semibold ${headingStyle}`}>
                  Delivered {formatTime(delivery.handoverVerifiedAt)}. Thank
                  you!
                </p>
              )}
            </article>
          ))
        )}
      </section>
    </div>
  );
}

export default NgoDeliveries;
