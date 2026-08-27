import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import MobileNav from "../components/MobileNav";

export default function AppLayout() {
  const [globalSearch, setGlobalSearch] = useState("");

  return (
    <div className="min-h-screen bg-[var(--medical-bg)]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1700px]">
        <Sidebar />

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar searchTerm={globalSearch} onSearchChange={setGlobalSearch} />
          <MobileNav />
          <main className="flex-1 p-4 md:p-6">
            <Outlet context={{ globalSearch }} />
          </main>
        </div>
      </div>
    </div>
  );
}
