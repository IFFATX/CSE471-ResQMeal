// Landing page (Member-4): "Impact", live totals from the impact API that count up on screen

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, HandHeart, Leaf, Scale, Truck } from "lucide-react";
import { revealClass, useReveal } from "./useReveal";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : "");
const OVERVIEW_URL = `${API_BASE}/api/impact/overview`;

const STATS = [
  {
    key: "mealsSaved",
    label: "Meals saved",
    icon: HandHeart,
    unit: "",
    decimals: 0,
  },
  {
    key: "foodRescuedKg",
    label: "Food rescued",
    icon: Scale,
    unit: " kg",
    decimals: 1,
  },
  {
    key: "co2AvoidedKg",
    label: "CO₂ avoided",
    icon: Leaf,
    unit: " kg",
    decimals: 0,
  },
  {
    key: "completedDeliveries",
    label: "Deliveries completed",
    icon: Truck,
    unit: "",
    decimals: 0,
  },
];

const COUNT_MS = 1400;

// A number that counts up from 0 once `start` is true
function CountUp({ value, decimals, start }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!start) return undefined;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const begin = performance.now();
    let frame;

    const step = (now) => {
      const progress = reduceMotion ? 1 : Math.min(1, (now - begin) / COUNT_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      setShown(value * eased);
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, start]);

  return shown.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function ImpactSection() {
  const [ref, visible] = useReveal();
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(OVERVIEW_URL);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Failed");
        setStats(data);
      } catch {
        setFailed(true);
      }
    };

    load();
  }, []);

  return (
    <section id="impact" className="scroll-mt-24 py-16 sm:py-20">
      <div
        ref={ref}
        className={`max-w-7xl mx-auto px-5 sm:px-8 ${revealClass(visible)}`}
      >
        {/* Heading */}
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-bold tracking-[0.15em] text-[#237A45] dark:text-[#A5D6A7]">
            IMPACT
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#211F1B] dark:text-[#F0F3EE]">
            Every rescue adds up
          </h2>
          <p className="mt-3 text-[#7A756A] dark:text-[#A8B5A9] text-base sm:text-lg">
            Live totals from food rescued through ResQMeal.
          </p>
        </div>

        {/* Stats */}
        {failed ? (
          <p className="mt-8 p-5 rounded-2xl bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] text-[#7A756A] dark:text-[#A8B5A9]">
            Live numbers will appear here once the server is reachable.
          </p>
        ) : (
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {STATS.map(({ key, label, icon: Icon, unit, decimals }) => (
              <div
                key={key}
                className="p-5 sm:p-6 rounded-3xl bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] hover:-translate-y-1 hover:shadow-lg transition"
              >
                <div className="w-11 h-11 rounded-xl bg-[#E1E9D9] dark:bg-[#293A30] flex items-center justify-center">
                  <Icon
                    size={22}
                    className="text-[#237A45] dark:text-[#A5D6A7]"
                  />
                </div>
                <p className="mt-5 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#211F1B] dark:text-[#F0F3EE] tabular-nums">
                  {stats ? (
                    <>
                      <CountUp
                        value={Number(stats[key]) || 0}
                        decimals={decimals}
                        start={visible}
                      />
                      {unit}
                    </>
                  ) : (
                    "…"
                  )}
                </p>
                <p className="mt-1 text-sm sm:text-base text-[#7A756A] dark:text-[#A8B5A9]">
                  {label}
                </p>
              </div>
            ))}
          </div>
        )}

        {stats && (
          <p className="mt-5 text-sm text-[#7A756A] dark:text-[#A8B5A9]">
            {Number(stats.activeMembers || 0).toLocaleString("en-US")} active
            members · {Number(stats.totalListings || 0).toLocaleString("en-US")}{" "}
            food listings so far.
            {stats.assumptions && (
              <>
                {" "}
                Estimates use {stats.assumptions.kgPerMeal} kg of food per meal
                and {stats.assumptions.co2KgPerKgFood} kg of CO₂ per kg of food.
              </>
            )}
          </p>
        )}

        {/* Call to action */}
        <div className="mt-12 rounded-3xl bg-[#237A45] px-6 sm:px-10 py-10 sm:py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              Have food to share, or time to help?
            </h3>
            <p className="mt-2 text-[#E1E9D9]">
              Join as a donor, NGO or volunteer in a minute.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 bg-white text-[#237A45] px-6 py-3.5 rounded-xl font-semibold hover:bg-[#F3EBDD] transition"
            >
              Join ResQMeal
              <ArrowRight size={17} />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center px-6 py-3.5 rounded-xl font-semibold text-white border border-white/50 hover:bg-white/10 transition"
            >
              Log in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ImpactSection;
