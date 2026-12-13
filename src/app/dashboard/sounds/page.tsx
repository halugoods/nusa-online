"use client";

import { Suspense } from "react";
import DashboardShell from "../_components/DashboardShell";
import NotifikasiTab from "../_components/NotifikasiTab";

export default function SoundsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-gray-400">Memuat...</div>}>
      <DashboardShell activeTab="sounds">
        <NotifikasiTab />
      </DashboardShell>
    </Suspense>
  );
}
