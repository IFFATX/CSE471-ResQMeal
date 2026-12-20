// How It Works page (Member-4): the steps from surplus food to a delivered meal

import { Link } from "react-router-dom";
import {
  Bike,
  Building2,
  ClipboardCheck,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Store,
  Utensils,
} from "lucide-react";

const STEPS = [
  {
    icon: Utensils,
    title: "Donor posts surplus food",
    text: "A restaurant, shop or household lists the food, servings, pickup time and location.",
  },
  {
    icon: ClipboardCheck,
    title: "NGO claims it",
    text: "NGOs find food nearby and request a claim. The donor confirms which NGO gets it.",
  },
  {
    icon: PackageCheck,
    title: "NGO requests a pickup",
    text: "The NGO adds the drop-off address, when the food was cooked and how it is stored.",
  },
  {
    icon: ShieldCheck,
    title: "Volunteer checks and accepts",
    text: "Volunteers in the area see a food safety check for each request, then accept one.",
  },
  {
    icon: MapPin,
    title: "Tracked delivery",
    text: "The donor and NGO follow the volunteer on a live map. One-time codes confirm the pickup and the handover.",
  },
];

const ROLES = [
  {
    icon: Store,
    name: "Donor",
    text: "Shares surplus food instead of throwing it away.",
  },
  {
    icon: Building2,
    name: "NGO",
    text: "Claims food and gets it to people who need it.",
  },
  {
    icon: Bike,
    name: "Volunteer",
    text: "Picks up the food and delivers it safely.",
  },
];

const card =
  "bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-3xl p-6 sm:p-8";

function HowItWorksPage() {
  return (
    <div className="max-w-4xl flex flex-col gap-6">
      {/* Heading */}
      <div>
        <h1 className="text-3xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          How ResQMeal works
        </h1>
        <p className="mt-1 text-[#7A756A] dark:text-[#A8B5A9]">
          From surplus food to a delivered meal in five steps.
        </p>
      </div>

      {/* Steps */}
      <section className={card}>
        <ol className="flex flex-col gap-6">
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="flex items-start gap-4">
              <div className="relative shrink-0">
                <div className="w-12 h-12 rounded-2xl bg-[#E3ECDD] dark:bg-[#263B2D] flex items-center justify-center">
                  <Icon
                    size={22}
                    className="text-[#237A45] dark:text-[#A5D6A7]"
                  />
                </div>
                <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#237A45] text-white text-xs font-bold flex items-center justify-center">
                  {index + 1}
                </span>
              </div>
              <div>
                <h2 className="font-semibold text-lg text-[#25251F] dark:text-[#E0E6DF]">
                  {title}
                </h2>
                <p className="mt-0.5 text-[#625E54] dark:text-[#A8B5A9]">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Roles */}
      <section>
        <h2 className="text-xl font-bold text-[#25251F] dark:text-[#E0E6DF] mb-4">
          Who does what
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ROLES.map(({ icon: Icon, name, text }) => (
            <div key={name} className={`${card} !p-5`}>
              <Icon size={26} className="text-[#237A45] dark:text-[#A5D6A7]" />
              <p className="mt-3 font-semibold text-[#25251F] dark:text-[#E0E6DF]">
                {name}
              </p>
              <p className="mt-1 text-sm text-[#625E54] dark:text-[#A8B5A9]">
                {text}
              </p>
            </div>
          ))}
        </div>
      </section>

      <Link
        to="/dashboard"
        className="self-start font-semibold text-[#237A45] dark:text-[#A5D6A7] hover:underline"
      >
        ← Back to Dashboard
      </Link>
    </div>
  );
}

export default HowItWorksPage;
