import Link from "next/link";
import DeleteAccountPanel from "@/components/account/DeleteAccountPanel";
import LogoutButton from "@/components/account/LogoutButton";
import ProductShell from "@/components/shells/ProductShell";
import { buildAccountDeletionPlan } from "@/lib/account-deletion";
import { accountCopy } from "@/lib/copy/accountCopy";
import { createClient } from "@/lib/supabase/server";

function maskUserId(value: string | null) {
  if (!value) {
    return "Nao disponivel";
  }

  return `${value.slice(0, 8)}...${value.slice(-4)}`;
}

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const deletionPlan = user ? await buildAccountDeletionPlan(user.id) : null;

  return (
    <ProductShell>
      <section className="oa-panel px-6 py-6 sm:px-8 sm:py-8">
        <p className="oa-eyebrow">{accountCopy.hero.eyebrow}</p>
        <h1 className="mt-4 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">
          {accountCopy.hero.title}
        </h1>
        <p className="mt-3 max-w-3xl text-sm text-[var(--oa-muted)]">
          {accountCopy.hero.subtitle}
        </p>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <section className="space-y-6">
          <article className="oa-panel p-6">
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
              {accountCopy.sections.profile.eyebrow}
            </p>
            <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
              {accountCopy.sections.profile.title}
            </h2>
            <p className="mt-3 text-sm text-[var(--oa-muted)]">
              {accountCopy.sections.profile.body}
            </p>

            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="oa-panel-soft p-4">
                <dt className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                  Email
                </dt>
                <dd className="mt-2 text-sm font-medium text-[var(--oa-ink-strong)]">
                  {user?.email ?? "Nao disponivel"}
                </dd>
              </div>
              <div className="oa-panel-soft p-4">
                <dt className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                  User ID
                </dt>
                <dd className="mt-2 text-sm font-medium text-[var(--oa-ink-strong)]">
                  {maskUserId(user?.id ?? null)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/dashboard" className="oa-button-primary px-4 py-2 text-sm">
                {accountCopy.links.backToDashboard}
              </Link>
              <Link href="/help" className="oa-button-secondary px-4 py-2 text-sm">
                {accountCopy.links.openHelp}
              </Link>
            </div>
          </article>

          <article className="oa-panel p-6">
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
              {accountCopy.sections.session.eyebrow}
            </p>
            <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
              {accountCopy.sections.session.title}
            </h2>
            <p className="mt-3 text-sm text-[var(--oa-muted)]">
              {accountCopy.sections.session.body}
            </p>

            <div className="mt-6">
              <LogoutButton label={accountCopy.sections.session.ctaLabel} />
            </div>
          </article>
        </section>

        <aside className="rounded-[28px] border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] p-6">
          <p className="text-xs uppercase tracking-[0.14em] text-[#9a3412]">
            {accountCopy.sections.risk.eyebrow}
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
            {accountCopy.sections.risk.title}
          </h2>
          <p className="mt-3 text-sm text-[var(--oa-ink)]">
            {accountCopy.sections.risk.body}
          </p>

          {deletionPlan ? (
            <>
              <div className="mt-6 rounded-2xl border border-[rgba(194,65,12,0.18)] bg-white/80 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[#9a3412]">
                  {accountCopy.sections.risk.supportTitle}
                </p>
                <p className="mt-2 text-sm text-[var(--oa-ink)]">
                  {deletionPlan.supportMessage}
                </p>
                <p className="mt-3 text-sm font-medium text-[#9a3412]">
                  {deletionPlan.irreversibleNotice}
                </p>
              </div>

              <div className="mt-6 grid gap-4">
                <div className="rounded-2xl border border-[rgba(194,65,12,0.18)] bg-white/80 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-[#9a3412]">
                    {accountCopy.sections.risk.willDeleteTitle}
                  </p>
                  <ul className="mt-3 space-y-2 text-sm text-[var(--oa-ink)]">
                    {deletionPlan.willDelete.map((item) => (
                      <li key={item} className="flex items-start gap-3">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#c2410c]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-[rgba(194,65,12,0.18)] bg-white/80 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-[#9a3412]">
                    {accountCopy.sections.risk.willKeepTitle}
                  </p>
                  <ul className="mt-3 space-y-2 text-sm text-[var(--oa-ink)]">
                    {deletionPlan.willKeep.map((item) => (
                      <li key={item} className="flex items-start gap-3">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--oa-muted-soft)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <DeleteAccountPanel plan={deletionPlan} />
            </>
          ) : null}
        </aside>
      </div>
    </ProductShell>
  );
}
