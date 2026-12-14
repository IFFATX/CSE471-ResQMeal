// Volunteer view: open requests, accept, then confirm pickup and handover with codes

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CircleCheck,
  Hand,
  KeyRound,
  MapPin,
  PackageCheck,
  Truck,
} from "lucide-react";
import { deliveryApi, formatTime, useAutoRefresh } from "./deliveryApi";

import { useShareLocation } from "./useShareLocation";
import { LocationSharingNote } from "./LiveTracking";
import {
  DeliveryInfo,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
  StatusSteps,
  cardStyle,
  headingStyle,
  inputStyle,
  mutedStyle,
  primaryButton,
  textStyle,
} from "./DeliveryParts";

function VolunteerDeliveries() {
  const [active, setActive] = useState(null);
  const [requests, setRequests] = useState([]);
  const [history, setHistory] = useState([]);
  const [profile, setProfile] = useState(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "success", text: "" });
  const sharing = useShareLocation(active?._id);

  const loadAll = useCallback(async () => {
    try {
      const [activeData, availableData, mineData] = await Promise.all([
        deliveryApi("/active"),
        deliveryApi("/available"),
        deliveryApi("/mine"),
      ]);

      setActive(activeData.data);
      setRequests(availableData.data || []);
      setProfile(availableData.volunteer || null);
      setHistory((mineData.data || []).filter((d) => d.status === "delivered"));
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

  const acceptRequest = async (id) => {
    setBusy(true);
    setNotice({ type: "success", text: "" });

    try {
      const data = await deliveryApi(`/${id}/accept`, { method: "PUT" });
      setNotice({ type: "success", text: data.message });
      setCode("");
      loadAll();
    } catch (error) {
      setNotice({ type: "error", text: error.message });
      loadAll();
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (e) => {
    e.preventDefault();
    if (!active) return;

    const type = active.status === "assigned" ? "pickup" : "handover";

    setBusy(true);
    setNotice({ type: "success", text: "" });

    try {
      const data = await deliveryApi(`/${active._id}/verify-otp`, {
        method: "POST",
        body: { type, otp: code.trim() },
      });

      setNotice({ type: "success", text: data.message });
      setCode("");
      loadAll();
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  };

  const isPickup = active?.status === "assigned";

  return (
    <div className="space-y-8">
      <PageHeader
        title="Deliveries"
        subtitle="Accept a delivery near you, collect the food, and hand it over to the NGO."
        onRefresh={loadAll}
      />

      <Notice type={notice.type} text={notice.text} />

      {loading ? (
        <p className={mutedStyle}>Loading...</p>
      ) : active ? (
        /* Active delivery */
        <section className={`${cardStyle} p-6 sm:p-8 space-y-6`}>
          <div className="flex items-center justify-between gap-3">
            <h2
              className={`flex items-center gap-2 text-xl font-bold ${headingStyle}`}
            >
              <Truck size={22} aria-hidden="true" />
              My active delivery
            </h2>
            <StatusBadge status={active.status} />
          </div>

          <StatusSteps status={active.status} />
          <DeliveryInfo delivery={active} showContacts />
          <LocationSharingNote sharing={sharing} />

          <form
            onSubmit={verifyCode}
            className="rounded-xl bg-[#F3EBDD] dark:bg-[#293A30] p-5 space-y-4"
          >
            <div>
              <p className={`font-semibold ${textStyle}`}>
                {isPickup
                  ? "Step 1: Collect the food from the donor"
                  : "Step 2: Hand the food over to the NGO"}
              </p>
              <p className={`text-sm mt-1 ${mutedStyle}`}>
                {isPickup
                  ? "Go to the pickup address and ask the donor for the 6-digit pickup code."
                  : "Take the food to the drop-off address and ask the NGO for the 6-digit handover code."}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="sr-only" htmlFor="otp">
                  {isPickup ? "Pickup code" : "Handover code"}
                </label>
                <input
                  id="otp"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  inputMode="numeric"
                  placeholder="6-digit code"
                  className={`${inputStyle} text-lg tracking-[0.3em] font-bold`}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className={primaryButton}
              >
                <KeyRound size={18} aria-hidden="true" />
                {isPickup ? "Confirm pickup" : "Confirm handover"}
              </button>
            </div>
          </form>
        </section>
      ) : (
        /* Open requests */
        <section className="space-y-4">
          {/* Service area and availability come from the volunteer profile */}
          <div
            className={`${cardStyle} p-5 flex flex-wrap items-center justify-between gap-3`}
          >
            {profile?.hasProfile ? (
              <>
                <p className={`flex items-center gap-2 text-sm ${textStyle}`}>
                  <MapPin
                    size={16}
                    className="text-[#237A45] dark:text-[#A5D6A7]"
                    aria-hidden="true"
                  />
                  <span className={mutedStyle}>My service area:</span>
                  <span className="font-semibold">{profile.serviceArea}</span>
                </p>
                <span
                  className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                    profile.isAvailable
                      ? "bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300"
                      : "bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                  }`}
                >
                  {profile.isAvailable ? "Available" : "Unavailable"}
                </span>
              </>
            ) : (
              <p className={`text-sm ${textStyle}`}>
                Set up your volunteer profile to see delivery requests.
              </p>
            )}
            <Link
              to="/dashboard/profile"
              className={`text-sm font-semibold ${headingStyle} hover:underline`}
            >
              {profile?.hasProfile ? "Edit profile →" : "Set up profile →"}
            </Link>
          </div>

          <h2 className={`text-xl font-bold ${headingStyle}`}>
            Open delivery requests
          </h2>

          {profile && !profile.hasProfile ? (
            <EmptyState
              icon={PackageCheck}
              title="No profile yet"
              text="Add your service area and turn availability on to see requests."
            />
          ) : profile && !profile.isAvailable ? (
            <EmptyState
              icon={PackageCheck}
              title="You're set to unavailable"
              text="Turn availability on in your profile to see requests in your area."
            />
          ) : requests.length === 0 ? (
            <EmptyState
              icon={PackageCheck}
              title="No open requests in your area right now"
              text="New requests appear here automatically."
            />
          ) : (
            requests.map((request) => (
              <article
                key={request._id}
                className={`${cardStyle} p-6 space-y-4`}
              >
                <DeliveryInfo delivery={request} />
                <button
                  type="button"
                  onClick={() => acceptRequest(request._id)}
                  disabled={busy}
                  className={primaryButton}
                >
                  <Hand size={18} aria-hidden="true" />
                  Accept delivery
                </button>
              </article>
            ))
          )}
        </section>
      )}

      {/* Completed deliveries */}
      {history.length > 0 && (
        <section className="space-y-3">
          <h2 className={`text-xl font-bold ${headingStyle}`}>
            Completed ({history.length})
          </h2>
          {history.map((delivery) => (
            <div
              key={delivery._id}
              className={`${cardStyle} px-5 py-4 flex flex-wrap items-center justify-between gap-2`}
            >
              <span
                className={`flex items-center gap-2 font-semibold ${textStyle}`}
              >
                <CircleCheck
                  size={18}
                  className="text-[#237A45] dark:text-[#A5D6A7]"
                  aria-hidden="true"
                />
                {delivery.foodName} · {delivery.servings} servings
              </span>
              <span className={`text-sm ${mutedStyle}`}>
                Delivered {formatTime(delivery.handoverVerifiedAt)}
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export default VolunteerDeliveries;
