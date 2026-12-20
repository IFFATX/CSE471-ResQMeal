// Landing page (Member-4): "Who it's for", switch between Donor, NGO and Volunteer

import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bike, Building2, Check, Store } from "lucide-react";
import { revealClass, useReveal } from "./useReveal";

const ROLES = [
  {
    key: "donor",
    name: "Donor",
    icon: Store,
    tagline:
      "Restaurants, shops, events and households with good food to spare.",
    points: [
      "Post surplus food with a photo, servings and pickup window",
      "Review NGO claims and confirm one",
      "Hand over with a one-time pickup code",
      "Follow the volunteer live on a map",
    ],
  },
  {
    key: "ngo",
    name: "NGO",
    icon: Building2,
    tagline: "Verified organisations that get food to people who need it.",
    points: [
      "Find food nearby on a list or a map",
      "Claim food and request a volunteer pickup",
      "Add cooking time and storage for the safety check",
      "Confirm the delivery with a handover code",
    ],
  },
  {
    key: "volunteer",
    name: "Volunteer",
    icon: Bike,
    tagline: "People with a bike, cycle or van and a little time to help.",
    points: [
      "Set your service area, vehicle and availability",
      "See a food safety check before accepting",
      "Share your live location during a delivery",
      "Confirm pickup and handover with one-time codes",
    ],
  },
];

function RolesSection() {
  const [ref, visible] = useReveal();
  const [selected, setSelected] = useState("donor");
  const role = ROLES.find((item) => item.key === selected);
  const RoleIcon = role.icon;

  return (
    <section
      id="roles"
      className="scroll-mt-24 py-16 sm:py-20 bg-[#FFFCF5]/60 dark:bg-[#202923]/40"
    >
      <div
        ref={ref}
        className={`max-w-7xl mx-auto px-5 sm:px-8 ${revealClass(visible)}`}
      >
        {/* Heading */}
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-bold tracking-[0.15em] text-[#237A45] dark:text-[#A5D6A7]">
            WHO IT'S FOR
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#211F1B] dark:text-[#F0F3EE]">
            One platform, three ways to help
          </h2>
        </div>

        {/* Role switcher */}
        <div
          role="tablist"
          aria-label="Roles"
          className="mt-8 grid grid-cols-3 sm:inline-flex gap-2 p-1.5 rounded-2xl bg-[#E8E1D5] dark:bg-[#171D19] border border-[#E8DDC9] dark:border-[#3D4A40]"
        >
          {ROLES.map(({ key, name, icon: Icon }) => {
            const isSelected = key === selected;

            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelected(key)}
                className={`inline-flex items-center justify-center gap-2 px-2 sm:px-5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  isSelected
                    ? "bg-[#237A45] text-white shadow-sm"
                    : "text-[#625E54] dark:text-[#E0E6DF] hover:text-[#237A45] dark:hover:text-[#A5D6A7]"
                }`}
              >
                <Icon size={18} className="hidden sm:block" />
                {name}
              </button>
            );
          })}
        </div>

        {/* Selected role */}
        <div
          key={selected}
          role="tabpanel"
          className="mt-6 animate-pop-in grid grid-cols-1 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-6"
        >
          <div className="bg-[#237A45] rounded-3xl p-7 sm:p-8 text-white flex flex-col">
            <RoleIcon size={40} strokeWidth={1.8} />
            <h3 className="mt-5 text-2xl sm:text-3xl font-extrabold">
              {role.name}
            </h3>
            <p className="mt-2 text-[#E1E9D9] leading-relaxed">
              {role.tagline}
            </p>
            <Link
              to="/register"
              className="mt-6 lg:mt-auto self-start inline-flex items-center gap-2 bg-white text-[#237A45] px-5 py-3 rounded-xl font-semibold hover:bg-[#F3EBDD] transition"
            >
              Join as{" "}
              {role.name === "NGO" ? "an NGO" : `a ${role.name.toLowerCase()}`}
              <ArrowRight size={17} />
            </Link>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {role.points.map((point) => (
              <li
                key={point}
                className="flex items-start gap-3 p-5 rounded-2xl bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] hover:-translate-y-0.5 hover:shadow-md transition"
              >
                <span className="w-7 h-7 shrink-0 rounded-full bg-[#E1E9D9] dark:bg-[#293A30] flex items-center justify-center">
                  <Check
                    size={16}
                    strokeWidth={2.5}
                    className="text-[#237A45] dark:text-[#A5D6A7]"
                  />
                </span>
                <span className="font-medium text-[#37332D] dark:text-[#E0E6DF]">
                  {point}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default RolesSection;
