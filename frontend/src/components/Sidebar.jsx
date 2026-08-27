import { NavLink } from "react-router-dom";

const navigationItems = [
  { label: "Dashboard", to: "/app/dashboard", icon: "DB" },
  { label: "Patients", to: "/app/patients", icon: "PT" },
  { label: "Reports", to: "/app/reports", icon: "RP" },
  { label: "Voice Assistant", to: "/app/voice-assistant", icon: "VA" },
  { label: "Prescriptions", to: "/app/prescriptions", icon: "PR" },
  { label: "Settings", to: "/app/settings", icon: "ST" }
];

export default function Sidebar() {
  return (
    <aside className="medical-panel hidden w-72 flex-col border-r border-blue-100 p-5 lg:flex">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-sm font-bold text-white">
          H+
        </div>
        <div>
          <p className="text-base font-semibold text-slate-900">CareSync Hospital</p>
          <p className="text-xs text-slate-500">Clinical Command Center</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-2">
        {navigationItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                isActive
                  ? "bg-gradient-to-r from-blue-600 to-teal-500 text-white shadow-lg shadow-blue-600/25"
                  : "text-slate-700 hover:bg-blue-50 hover:text-blue-700"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-[10px] font-semibold tracking-wide ${
                    isActive ? "bg-white/20 text-white" : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
        <p className="text-sm font-semibold text-blue-900">Need help?</p>
        <p className="mt-1 text-xs text-blue-700">Reach IT support for secure telemedicine setup and EMR sync.</p>
      </div>
    </aside>
  );
}
