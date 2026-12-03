import type { Metadata } from "next";
import { Suspense } from "react";
import Marketing from "@/components/marketing/Marketing";

export const metadata: Metadata = { title: "Marketing con IA", robots: { index: false, follow: false } };

export default function PaginaMarketing() {
  return (
    <section className="seccion" style={{ paddingTop: 36 }}>
      <div className="contenedor"><Suspense><Marketing /></Suspense></div>
    </section>
  );
}
