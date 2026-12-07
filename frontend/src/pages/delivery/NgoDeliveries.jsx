// NGO view: request a pickup, follow deliveries, show the handover code

import { useCallback, useEffect, useState } from "react";
import { Ban, KeyRound, PackageCheck, Truck } from "lucide-react";
import { deliveryApi, formatTime, useAutoRefresh } from "./deliveryApi";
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
} from "./DeliveryParts";

// Date → "2026-12-08T18:00" for a datetime-local input
const toLocalInput = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
};

const emptyForm = () => ({
  donorId: "",
  foodName: "",
  foodType: "veg",
  servings: "",
  quantityKg: "",
  pickupAddress: "",
  pickupArea: "",
  dropoffAddress: "",
  pickupDeadline: toLocalInput(new Date(Date.now() + 3 * 60 * 60 * 1000)),
});

function NgoDeliveries() {
  const [donors, setDonors] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [deliveries, setDeliveries] = useState([]);
  const [codes, setCodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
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

    deliveryApi("/donors")
      .then((data) => setDonors(data.data || []))
      .catch(() => setDonors([]));

    return () => clearTimeout(timer);
  }, [loadDeliveries]);

  useAutoRefresh(loadDeliveries);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice({ type: "success", text: "" });

    try {
      const data = await deliveryApi("/request", {
        method: "POST",
        body: {
          ...form,
          servings: Number(form.servings),
          quantityKg: Number(form.quantityKg),
          pickupDeadline: new Date(form.pickupDeadline).toISOString(),
        },
      });

      setNotice({ type: "success", text: data.message });
      setForm((prev) => ({
        ...emptyForm(),
        donorId: prev.donorId,
        dropoffAddress: prev.dropoffAddress,
      }));
      loadDeliveries();
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  const cancelRequest = async (id) => {
    setBusyId(id);
    try {
      const data = await deliveryApi(`/${id}/cancel`, { method: "PUT" });
      setNotice({ type: "success", text: data.message });
      loadDeliveries();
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
        subtitle="Request a pickup for claimed food and follow it until it reaches you."
        onRefresh={loadDeliveries}
      />

      <Notice type={notice.type} text={notice.text} />

      {/* Request pickup form */}
      <section className={`${cardStyle} p-6 sm:p-8`}>
        <h2
          className={`flex items-center gap-2 text-xl font-bold ${headingStyle}`}
        >
          <Truck size={22} aria-hidden="true" />
          Request a pickup
        </h2>
        <p className={`mt-1 text-sm ${mutedStyle}`}>
          Volunteers in the pickup area will see this request. The first one to
          accept gets it.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 grid sm:grid-cols-2 gap-5"
        >
          <div className="sm:col-span-2">
            <label className={labelStyle} htmlFor="donorId">
              Donor
            </label>
            <select
              id="donorId"
              name="donorId"
              value={form.donorId}
              onChange={handleChange}
              className={inputStyle}
              required
            >
              <option value="">Choose the donor</option>
              {donors.map((donor) => (
                <option key={donor._id} value={donor._id}>
                  {donor.name} ({donor.email})
                </option>
              ))}
            </select>
            <p className={`mt-1 text-xs ${mutedStyle}`}>
              For now you choose the donor here. Once claims are linked, this
              comes from your confirmed claim.
            </p>
          </div>

          <div>
            <label className={labelStyle} htmlFor="foodName">
              Food
            </label>
            <input
              id="foodName"
              name="foodName"
              value={form.foodName}
              onChange={handleChange}
              placeholder="Chicken biryani"
              className={inputStyle}
              required
            />
          </div>

          <div>
            <label className={labelStyle} htmlFor="foodType">
              Food type
            </label>
            <select
              id="foodType"
              name="foodType"
              value={form.foodType}
              onChange={handleChange}
              className={inputStyle}
            >
              <option value="veg">Veg</option>
              <option value="non-veg">Non-veg</option>
            </select>
          </div>

          <div>
            <label className={labelStyle} htmlFor="servings">
              Servings
            </label>
            <input
              id="servings"
              name="servings"
              type="number"
              min="1"
              step="1"
              value={form.servings}
              onChange={handleChange}
              placeholder="20"
              className={inputStyle}
              required
            />
          </div>

          <div>
            <label className={labelStyle} htmlFor="quantityKg">
              Quantity (kg)
            </label>
            <input
              id="quantityKg"
              name="quantityKg"
              type="number"
              min="0.1"
              step="0.1"
              value={form.quantityKg}
              onChange={handleChange}
              placeholder="6"
              className={inputStyle}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelStyle} htmlFor="pickupAddress">
              Pickup address
            </label>
            <input
              id="pickupAddress"
              name="pickupAddress"
              value={form.pickupAddress}
              onChange={handleChange}
              placeholder="House 12, Road 5, Mohakhali, Dhaka"
              className={inputStyle}
              required
            />
          </div>

          <div>
            <label className={labelStyle} htmlFor="pickupArea">
              Pickup area
            </label>
            <input
              id="pickupArea"
              name="pickupArea"
              value={form.pickupArea}
              onChange={handleChange}
              placeholder="Mohakhali"
              className={inputStyle}
              required
            />
          </div>

          <div>
            <label className={labelStyle} htmlFor="pickupDeadline">
              Pick up before
            </label>
            <input
              id="pickupDeadline"
              name="pickupDeadline"
              type="datetime-local"
              value={form.pickupDeadline}
              onChange={handleChange}
              className={inputStyle}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelStyle} htmlFor="dropoffAddress">
              Drop-off address (your NGO)
            </label>
            <input
              id="dropoffAddress"
              name="dropoffAddress"
              value={form.dropoffAddress}
              onChange={handleChange}
              placeholder="NGO office, Banani, Dhaka"
              className={inputStyle}
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className={primaryButton}
            >
              <Truck size={18} aria-hidden="true" />
              {submitting ? "Requesting..." : "Request pickup"}
            </button>
          </div>
        </form>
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
