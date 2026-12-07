// Volunteer view: open requests, accept, then confirm pickup and handover with codes

import { useCallback, useEffect, useState } from "react";
import {
  CircleCheck,
  Hand,
  KeyRound,
  PackageCheck,
  Search,
  Truck,
} from "lucide-react";
import { deliveryApi, formatTime, useAutoRefresh } from "./deliveryApi";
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
  labelStyle,
  mutedStyle,
  primaryButton,
  textStyle,
} from "./DeliveryParts";

function VolunteerDeliveries() {
  const [active, setActive] = useState(null);
  const [requests, setRequests] = useState([]);
  const [history, setHistory] = useState([]);
  const [area, setArea] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "success", text: "" });

  const loadAll = useCallback(async () => {
    try {
      const query = area.trim()
        ? `?area=${encodeURIComponent(area.trim())}`
        : "";

      const [activeData, availableData, mineData] = await Promise.all([
        deliveryApi("/active"),
        deliveryApi(`/available${query}`),
        deliveryApi("/mine"),
      ]);

      setActive(activeData.data);
      setRequests(availableData.data || []);
      setHistory((mineData.data || []).filter((d) => d.status === "delivered"));
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  }, [area]);

  // Load now, and again shortly after the area is typed
  useEffect(() => {
    const timer = setTimeout(loadAll, 300);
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
          <div className={`${cardStyle} p-5`}>
            <label className={labelStyle} htmlFor="area">
              My service area
            </label>
            <div className="relative">
              <Search
                size={17}
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedStyle}`}
                aria-hidden="true"
              />
              <input
                id="area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Mohakhali (leave empty to see all areas)"
                className={`${inputStyle} pl-10`}
              />
            </div>
            <p className={`mt-1 text-xs ${mutedStyle}`}>
              For now you type your area here. Once volunteer profiles are
              linked, it comes from your profile.
            </p>
          </div>

          <h2 className={`text-xl font-bold ${headingStyle}`}>
            Open delivery requests
          </h2>

          {requests.length === 0 ? (
            <EmptyState
              icon={PackageCheck}
              title="No open requests right now"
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
