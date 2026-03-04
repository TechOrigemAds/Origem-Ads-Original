import DashboardPreview from "@/components/DashboardPreview";
import Hero from "@/components/Hero";
import Pricing from "@/components/Pricing";

export default function Home() {
  return (
    <main className="container">
      <Hero />

      <div className="mt-20">
        <DashboardPreview />
      </div>

      <Pricing />
    </main>
  );
}
