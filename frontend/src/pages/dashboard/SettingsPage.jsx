// Settings page (Member-4): view and update your account details, and log out

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, LogOut, Save, UserRound } from "lucide-react";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : "");
const ACCOUNT_URL = `${API_BASE}/api/auth/me`;

const ROLE_LABELS = {
  donor: "Donor",
  ngo: "NGO",
  volunteer: "Volunteer",
  admin: "Admin",
};

// The logged-in user saved by Login.jsx
const readUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

const inputClass =
  "w-full px-4 py-3 rounded-xl border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] text-gray-700 dark:text-[#E0E6DF] outline-none focus:ring-2 focus:ring-[#6B8F71] disabled:opacity-60 disabled:cursor-not-allowed";

const labelClass =
  "block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2";

function SettingsPage() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem("token");

  // What is saved on the account, and what is in the form
  const [account, setAccount] = useState(readUser);
  const [form, setForm] = useState(() => {
    const user = readUser();
    return {
      name: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
    };
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Load the full account (the login response has no phone number)
  useEffect(() => {
    if (!token) return;

    const load = async () => {
      try {
        const response = await fetch(ACCOUNT_URL, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || "Couldn't load your account.");

        setAccount(data.user);
        setForm({
          name: data.user.name || "",
          email: data.user.email || "",
          phone: data.user.phone || "",
        });
      } catch (error) {
        setMessage({ type: "error", text: error.message });
      }
    };

    load();
  }, [token]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setMessage({ type: "", text: "" });
  };

  const changed =
    account &&
    (form.name.trim() !== (account.name || "") ||
      form.email.trim().toLowerCase() !== (account.email || "") ||
      form.phone.trim() !== (account.phone || ""));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: "", text: "" });

    try {
      const response = await fetch(ACCOUNT_URL, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.message || "Couldn't save your details.");

      // Keep the logged-in user in step, so other pages show the new details
      const stored = readUser() || {};
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          ...stored,
          name: data.user.name,
          email: data.user.email,
          phone: data.user.phone,
        }),
      );

      setAccount(data.user);
      setForm({
        name: data.user.name,
        email: data.user.email,
        phone: data.user.phone,
      });
      setMessage({
        type: "success",
        text: data.message || "Your account details are saved.",
      });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const logout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    navigate("/");
  };

  const isNgo = account?.role === "ngo";

  return (
    <div className="max-w-3xl flex flex-col gap-6">
      {/* Heading */}
      <div>
        <h1 className="text-3xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          Settings
        </h1>
        <p className="mt-1 text-[#7A756A] dark:text-[#A8B5A9]">
          View and update your account details.
        </p>
      </div>

      <section className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E3ECDD] dark:bg-[#263B2D] flex items-center justify-center">
            <UserRound
              size={20}
              className="text-[#237A45] dark:text-[#A5D6A7]"
            />
          </div>
          <h2 className="text-xl font-bold text-[#25251F] dark:text-[#E0E6DF]">
            Account
          </h2>
        </div>

        {!token || !account ? (
          <p className="mt-5 text-[#7A756A] dark:text-[#A8B5A9]">
            Log in to see your account details.
          </p>
        ) : (
          <form onSubmit={handleSave} className="mt-5 flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="settings-name" className={labelClass}>
                  Name
                </label>
                <input
                  id="settings-name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  disabled={isNgo}
                  maxLength={60}
                  required
                  className={inputClass}
                />
                {isNgo && (
                  <p className="mt-1.5 text-xs text-[#7A756A] dark:text-[#A8B5A9]">
                    Your NGO name is linked to your food claims, so it can't be
                    changed here.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="settings-email" className={labelClass}>
                  Email
                </label>
                <input
                  id="settings-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="settings-phone" className={labelClass}>
                  Phone
                </label>
                <input
                  id="settings-phone"
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="01XXXXXXXXX"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <p className={labelClass}>Account type</p>
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#F3EBDD] dark:bg-[#171D19] text-[#25251F] dark:text-[#E0E6DF]">
                  <BadgeCheck
                    size={18}
                    className="text-[#237A45] dark:text-[#A5D6A7]"
                  />
                  {ROLE_LABELS[account.role] || account.role}
                </div>
              </div>
            </div>

            {message.text && (
              <div
                role={message.type === "error" ? "alert" : "status"}
                className={`p-3 rounded-xl text-sm border ${
                  message.type === "success"
                    ? "bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-300 border-green-200 dark:border-green-800"
                    : "bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
                }`}
              >
                {message.text}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={!changed || saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#237A45] dark:bg-[#39834D] text-white font-semibold hover:bg-[#195D34] dark:hover:bg-[#4B9A5E] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save size={18} />
                {saving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
              >
                <LogOut size={18} />
                Log out
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export default SettingsPage;
