import LandingNavbar from "./LandingNavbar";
import Hero from "./Hero";
import HowItWorksSection from "./HowItWorksSection";
import RolesSection from "./RolesSection";
import ImpactSection from "./ImpactSection";

function Home() {
  return (
    <main className="min-h-screen bg-[#F3EBDD] dark:bg-[#171D19] transition-colors duration-300">
      <LandingNavbar />

      <Hero />

      <HowItWorksSection />

      <RolesSection />

      <ImpactSection />

      <footer className="py-8 text-center text-sm text-[#7A756A] dark:text-[#A8B5A9] border-t border-[#E8DDC9] dark:border-[#3D4A40]">
        © {new Date().getFullYear()} ResQMeal · Smart Surplus Food Rescue
        Network
      </footer>
    </main>
  );
}

export default Home;
