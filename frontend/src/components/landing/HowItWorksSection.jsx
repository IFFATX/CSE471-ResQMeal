// Landing page (Member-4): "How it works", an interactive five-step walkthrough

import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  MapPin,
  PackageCheck,
  Pause,
  Play,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import { revealClass, useReveal } from "./useReveal";

const STEPS = [
  {
    icon: Utensils,
    who: "Donor",
    title: "Post surplus food",
    text: "A restaurant, shop or household lists the food with a photo, servings, pickup window and location.",
  },
  {
    icon: ClipboardCheck,
    who: "NGO",
    title: "Claim it",
    text: "NGOs find food nearby on a list or map and request a claim. The donor confirms which NGO gets it.",
  },
  {
    icon: PackageCheck,
    who: "NGO",
    title: "Request a pickup",
    text: "The NGO adds the drop-off address, when the food was cooked and how it is stored.",
  },
  {
    icon: ShieldCheck,
    who: "Volunteer",
    title: "Check safety and accept",
    text: "Volunteers in the area see whether the food will still be safe on arrival, using the food type, cooking time, storage and real travel time.",
  },
  {
    icon: MapPin,
    who: "Everyone",
    title: "Track and deliver",
    text: "The donor and NGO follow the volunteer on a live map. One-time codes confirm the pickup and the handover.",
  },
];

const STEP_MS = 5000;
const TICK_MS = 100;

function HowItWorksSection() {
  const [ref, visible] = useReveal();
  const [{ active, elapsed }, setProgress] = useState({
    active: 0,
    elapsed: 0,
  });
  const [playing, setPlaying] = useState(true);

  // Auto-play: move to the next step every few seconds while the section is on screen
  useEffect(() => {
    if (!playing || !visible) return undefined;

    const timer = setInterval(() => {
      setProgress(({ active: step, elapsed: time }) =>
        time + TICK_MS < STEP_MS
          ? { active: step, elapsed: time + TICK_MS }
          : { active: (step + 1) % STEPS.length, elapsed: 0 },
      );
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [playing, visible]);

  const choose = (index) => {
    setProgress({ active: index, elapsed: 0 });
    setPlaying(false);
  };

  const step = STEPS[active];
  const StepIcon = step.icon;

  return (
    <section id="how-it-works" className="scroll-mt-24 py-16 sm:py-20">
      <div
        ref={ref}
        className={`max-w-7xl mx-auto px-5 sm:px-8 ${revealClass(visible)}`}
      >
        {/* Heading */}
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-bold tracking-[0.15em] text-[#237A45] dark:text-[#A5D6A7]">
            HOW IT WORKS
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#211F1B] dark:text-[#F0F3EE]">
            From surplus to a full plate in five steps
          </h2>
          <p className="mt-3 text-[#7A756A] dark:text-[#A8B5A9] text-base sm:text-lg">
            Click a step to see what happens, or let it play.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-6 lg:gap-10 items-start">
          {/* Step list */}
          <ol className="relative flex flex-col gap-2">
            {STEPS.map(({ icon: Icon, title, who }, index) => {
              const isActive = index === active;
              const isDone = index < active;

              return (
                <li key={title}>
                  <button
                    type="button"
                    onClick={() => choose(index)}
                    aria-current={isActive ? "step" : undefined}
                    className={`w-full flex items-center gap-4 p-3 sm:p-4 rounded-2xl text-left transition cursor-pointer ${
                      isActive
                        ? "bg-[#FFFCF5] dark:bg-[#202923] shadow-md ring-2 ring-[#237A45] dark:ring-[#A5D6A7]"
                        : "hover:bg-[#FFFCF5]/70 dark:hover:bg-[#202923]/70"
                    }`}
                  >
                    <span
                      className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center font-bold transition ${
                        isActive || isDone
                          ? "bg-[#237A45] text-white"
                          : "bg-[#E1E9D9] dark:bg-[#293A30] text-[#237A45] dark:text-[#A5D6A7]"
                      }`}
                    >
                      {isActive ? <Icon size={20} /> : index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-[#211F1B] dark:text-[#F0F3EE]">
                        {title}
                      </span>
                      <span className="block text-sm text-[#7A756A] dark:text-[#A8B5A9]">
                        {who}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Detail card */}
          <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-3xl shadow-xl p-6 sm:p-8 lg:sticky lg:top-28">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[#7A756A] dark:text-[#A8B5A9]">
                Step {active + 1} of {STEPS.length}
              </span>
              <button
                type="button"
                onClick={() => setPlaying((value) => !value)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold text-[#237A45] dark:text-[#A5D6A7] bg-[#E1E9D9] dark:bg-[#293A30] hover:opacity-90 transition cursor-pointer"
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
                {playing ? "Pause" : "Play"}
              </button>
            </div>

            {/* Auto-play progress */}
            <div className="mt-4 h-1.5 rounded-full bg-[#E8DDC9] dark:bg-[#3D4A40] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#237A45] dark:bg-[#A5D6A7]"
                style={{
                  width: `${playing ? (elapsed / STEP_MS) * 100 : 100}%`,
                }}
              />
            </div>

            <div key={active} className="mt-8 animate-pop-in">
              <div className="w-16 h-16 rounded-2xl bg-[#E1E9D9] dark:bg-[#293A30] flex items-center justify-center">
                <StepIcon
                  size={30}
                  className="text-[#237A45] dark:text-[#A5D6A7]"
                />
              </div>
              <span className="mt-5 inline-block px-3 py-1 rounded-full text-xs font-bold tracking-wide bg-[#237A45] text-white">
                {step.who.toUpperCase()}
              </span>
              <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#211F1B] dark:text-[#F0F3EE]">
                {step.title}
              </h3>
              <p className="mt-3 text-base sm:text-lg leading-relaxed text-[#625E54] dark:text-[#A8B5A9]">
                {step.text}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HowItWorksSection;
