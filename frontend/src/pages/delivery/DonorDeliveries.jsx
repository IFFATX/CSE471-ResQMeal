// Donor view: follow pickups of your food and show the pickup code

import { useCallback, useEffect, useState } from "react";
import { KeyRound, PackageCheck } from "lucide-react";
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
  mutedStyle,
  primaryButton,
} from "./DeliveryParts";

function DonorDeliveries() {
  const [deliveries, setDeliveries] = useState([]);
  const [codes, setCodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState({ type: "success", text: "" });

  const loadDeliveries = useCallback(async () => {
    try {
      const data = await deliveryApi("/mine");
      setDeliveries(data.data || []);
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadDeliveries, 0);
    return () => clearTimeout(timer);
  }, [loadDeliveries]);

  useAutoRefresh(loadDeliveries);

  const showPickupCode = async (id) => {
    setBusyId(id);
    try {
      const data = await deliveryApi(`/${id}/pickup-code`, { method: "POST" });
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
        subtitle="See who is collecting your food, and give them the pickup code when they arrive."
        onRefresh={loadDeliveries}
      />

      <Notice type={notice.type} text={notice.text} />

      <section className="space-y-4">
        {loading ? (
          <p className={mutedStyle}>Loading...</p>
        ) : deliveries.length === 0 ? (
          <EmptyState
            icon={PackageCheck}
            title="No pickups yet"
            text="When an NGO requests a pickup of your food, it appears here."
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
                <p className={`text-sm ${mutedStyle}`}>
                  Waiting for a volunteer to accept this pickup.
                </p>
              )}

              {delivery.status === "assigned" &&
                (codes[delivery._id] ? (
                  <CodeBox
                    label="Pickup code"
                    code={codes[delivery._id].otp}
                    expiresAt={codes[delivery._id].expiresAt}
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className={`text-sm ${mutedStyle}`}>
                      A volunteer is coming. When they arrive, show them a
                      pickup code.
                    </p>
                    <button
                      type="button"
                      onClick={() => showPickupCode(delivery._id)}
                      disabled={busyId === delivery._id}
                      className={primaryButton}
                    >
                      <KeyRound size={16} aria-hidden="true" />
                      Show pickup code
                    </button>
                  </div>
                ))}

              {delivery.status === "picked_up" && (
                <p className={`text-sm ${mutedStyle}`}>
                  Picked up {formatTime(delivery.pickupVerifiedAt)}. The
                  volunteer is taking it to the NGO.
                </p>
              )}

              {delivery.status === "delivered" && (
                <p className={`text-sm font-semibold ${headingStyle}`}>
                  Delivered {formatTime(delivery.handoverVerifiedAt)}. Thank you
                  for sharing your food!
                </p>
              )}
            </article>
          ))
        )}
      </section>
    </div>
  );
}

export default DonorDeliveries;
