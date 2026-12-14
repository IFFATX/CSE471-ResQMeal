import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";

import {
  LayoutDashboard,
  Utensils,
  MapPin,
  CircleHelp,
  HeartHandshake,
  BriefcaseBusiness,
  UserRound,
  Bell,
  Settings,
  Sprout,
  ChevronRight,
  Truck,
} from "lucide-react";

function Sidebar({ isOpen, closeSidebar }) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const token = sessionStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const apiBase = import.meta.env.VITE_API_URL || "";
        const res = await fetch(`${apiBase}/api/notifications?unreadOnly=true`, { headers });
        const json = await res.json();
        if (res.ok && json.success) {
          setUnreadCount(json.unreadCount || 0);
        }
      } catch {
        // ignore network errors
      }
    };

    fetchUnread();
    const timer = setInterval(fetchUnread, 15000);
    window.addEventListener("resqmeal-notifications-updated", fetchUnread);
    return () => {
      clearInterval(timer);
      window.removeEventListener("resqmeal-notifications-updated", fetchUnread);
    };
  }, []);
  const menuItems = [
    { name: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { name: "Explore Food", path: "/dashboard/food", icon: Utensils },
    { name: "Nearby Map", path: "/dashboard/map", icon: MapPin },
    { name: "How It Works", path: "/dashboard/how-it-works", icon: CircleHelp },
    {
      name: "Community Impact",
      path: "/dashboard/impact",
      icon: HeartHandshake,
    },
  ];

  const accountItems = [
    {
      name: "My Workspace",
      path: "/dashboard/my-workspace",
      icon: BriefcaseBusiness,
    },
    { name: "Deliveries", path: "/dashboard/deliveries", icon: Truck },
    { name: "My Profile", path: "/dashboard/profile", icon: UserRound },
    { name: "Notifications", path: "/dashboard/notifications", icon: Bell },
    { name: "Settings", path: "/dashboard/settings", icon: Settings },
  ];

  const renderMenu = (items) =>
    items.map((item) => {
      const Icon = item.icon;

      return (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === "/dashboard"}
          onClick={closeSidebar}
          className={({ isActive }) =>
            `group flex items-center gap-3 px-4 py-3 rounded-xl
            font-medium text-sm transition-all duration-200
            ${
              isActive
                ? "bg-[#237A45] text-white shadow-md"
                : "text-[#625E54] dark:text-[#A8B5A9] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] hover:text-[#237A45] dark:hover:text-[#A5D6A7]"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                size={19}
                strokeWidth={isActive ? 2.2 : 1.8}
                className="shrink-0"
                aria-hidden="true"
              />

              <span className="flex-1">{item.name}</span>

              {item.path === "/dashboard/notifications" && unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}

              {isActive && (
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
              )}
            </>
          )}
        </NavLink>
      );
    });

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          onClick={closeSidebar}
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed lg:sticky top-0 left-0 z-50
          h-screen w-72 shrink-0
          bg-[#FFFCF5] dark:bg-[#202923]
          border-r border-[#E8DDC9] dark:border-[#3D4A40]
          flex flex-col
          transition-transform duration-300
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Logo */}
        <div
          className="
          px-7 py-7
          border-b border-[#E8DDC9] dark:border-[#3D4A40]
        "
        >
          <div className="flex items-center gap-2">
            <Sprout
              size={29}
              strokeWidth={2}
              className="text-[#237A45] dark:text-[#A5D6A7]"
            />

            <h1
              className="
              text-2xl font-extrabold tracking-tight
              text-[#237A45] dark:text-[#A5D6A7]
            "
            >
              ResQMeal
            </h1>
          </div>

          <p
            className="
            text-xs font-medium
            text-[#7A756A] dark:text-[#A8B5A9]
            mt-2
          "
          >
            Smart Surplus Food Rescue Network
          </p>
        </div>

        {/* Main Navigation */}
        <nav
          className="
          flex-1 overflow-y-auto
          px-4 py-6 space-y-2
        "
        >
          <p
            className="
            text-[11px] font-bold tracking-widest
            text-[#A49A87] dark:text-[#758579]
            uppercase px-3 mb-4
          "
          >
            Main Menu
          </p>

          {renderMenu(menuItems)}

          {/* Account Navigation */}
          <div className="pt-7">
            <p
              className="
              text-[11px] font-bold tracking-widest
              text-[#A49A87] dark:text-[#758579]
              uppercase px-3 mb-4
            "
            >
              My Account
            </p>

            {renderMenu(accountItems)}
          </div>
        </nav>

        {/* Footer */}
        <div
          className="
          p-5
          border-t border-[#E8DDC9] dark:border-[#3D4A40]
        "
        >
          <p
            className="
            text-xs font-medium
            text-[#A49A87] dark:text-[#758579]
            text-center
          "
          >
            ResQMeal © 2026
          </p>

          <p
            className="
            text-xs text-[#A49A87] dark:text-[#758579]
            text-center mt-1
          "
          >
            Food for everyone. Waste for no one.
          </p>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
