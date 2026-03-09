export default function ApiDocsEnglishPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100 md:px-8">
      <div className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-[0_16px_40px_rgba(0,0,0,0.35)]">
        <header>
          <p className="text-xs uppercase tracking-[0.14em] text-slate-400">API Docs</p>
          <h1 className="mt-1 text-3xl font-bold">English Reference</h1>
          <p className="mt-2 text-sm text-slate-300">
            Authentication and billing reference for the attribution endpoint.
          </p>
        </header>

        <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <p className="text-xs uppercase tracking-[0.08em] text-slate-400">Endpoint</p>
          <p className="mt-2 font-mono text-sm text-emerald-200">GET /attribution</p>
          <p className="mt-2 text-sm text-slate-300">Cost: R$0.15 per use or included in Pro.</p>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <p className="text-xs uppercase tracking-[0.08em] text-slate-400">Required Headers</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="text-slate-400">
                <tr>
                  <th className="py-2">Header</th>
                  <th className="py-2">Required</th>
                  <th className="py-2">Description</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-800 text-slate-200">
                  <td className="py-2 font-mono">X-API-KEY</td>
                  <td className="py-2">Yes</td>
                  <td className="py-2">Unique key linked to a user in `public.users`.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <p className="text-xs uppercase tracking-[0.08em] text-slate-400">Rate Limits</p>
          <ul className="mt-3 list-disc pl-5 text-sm text-slate-200">
            <li>Free plan: 1000 requests/day.</li>
            <li>Pro plan: unlimited requests.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
