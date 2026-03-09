import type { ReactNode } from "react";
import SidebarNav from "@/components/dashboard/SidebarNav";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-950 text-white md:grid md:grid-cols-[248px_1fr]">
      <aside className="border-b border-slate-800 md:border-b-0 md:border-r md:border-slate-800">
        <SidebarNav />
      </aside>

      <div className="min-h-screen">{children}</div>
    </div>
  );
}
