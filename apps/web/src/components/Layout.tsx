import { NavLink, Outlet } from "react-router-dom";

const tabs = [
  { to: "/", label: "Garden", icon: "🌿" },
  { to: "/scan", label: "Scan", icon: "📷" },
  { to: "/community", label: "Community", icon: "💬" },
  { to: "/profile", label: "Profile", icon: "👤" }
];

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 pb-16">
        <Outlet />
      </main>
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 flex justify-around py-2">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to === "/"}
            className={({ isActive }) =>
              `flex flex-col items-center text-xs gap-0.5 px-3 py-1 rounded-md ${
                isActive ? "text-brand font-semibold" : "text-stone"
              }`
            }
          >
            <span className="text-lg">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
