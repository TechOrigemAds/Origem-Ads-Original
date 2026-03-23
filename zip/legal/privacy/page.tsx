import Link from "next/link";
import { legalCopy } from "@/lib/copy/legalCopy";

export default function LegalPrivacyPage() {
  const copy = legalCopy.privacy;

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
          <Link href="/signup" className="text-blue-300 underline-offset-2 hover:underline">
            {legalCopy.shared.backLabel}
          </Link>
          <span className="text-slate-600">/</span>
          <Link href="/help" className="text-blue-300 underline-offset-2 hover:underline">
            {legalCopy.shared.helpLabel}
          </Link>
        </div>

        <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white">{copy.title}</h1>
        <p className="mt-4 max-w-2xl text-base text-slate-300">{copy.subtitle}</p>

        <div className="mt-10 space-y-6">
          {copy.sections.map((section) => (
            <section key={section.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-semibold text-white">{section.title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-300">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
