import { NavLink } from "react-router-dom";

const navigationItems = [
  { label: "Dashboard", to: "/app/dashboard" },
  { label: "Patients", to: "/app/patients" },
  { label: "Reports", to: "/app/reports" },
  { label: "Voice", to: "/app/voice-assistant" },
  { label: "Rx", to: "/app/prescriptions" },
  { label: "Settings", to: "/app/settings" }
];

export default function MobileNav() {
  return (
    <nav className="medical-panel mx-4 mt-4 flex gap-2 overflow-x-auto p-2 lg:hidden">
      {navigationItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${
              isActive ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-700"
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
