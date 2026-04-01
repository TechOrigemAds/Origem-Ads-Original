export const authTheme = {
  shell:
    "relative min-h-screen overflow-hidden bg-[#0E0E0E] px-6 py-8 font-[var(--font-landing-body)] text-[#E5E2E1] sm:py-10",

  shellGlowTop:
    "pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_top,rgba(58,57,57,0.34),transparent_40%)]",

  shellGlowRight:
    "pointer-events-none fixed right-0 top-0 z-0 h-[320px] w-[320px] rounded-full bg-[#3A3939]/40 blur-[100px]",

  brandWrap:
    "relative z-10 mx-auto flex w-full max-w-[420px] items-center justify-start pb-6",

  brandLink: "inline-flex items-center gap-3 text-[#E5E2E1]",

  brandBadge:
    "inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFB800] text-sm font-bold text-[#271900]",

  brandText:
    "font-[var(--font-landing-display)] text-lg font-bold tracking-tight",

  centerWrap:
    "relative z-10 mx-auto flex w-full max-w-[420px] justify-center",

  card:
    "w-full rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.45)] sm:p-7",

  modalCard:
    "relative w-full max-w-[420px] max-h-[90vh] overflow-y-auto rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.45)] sm:p-6",

  modalOverlay:
    "fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/72 px-4 py-5 backdrop-blur-sm",

  overline: "text-[11px] font-medium uppercase tracking-[0.12em] text-[#D5C4AB]/70",

  heading:
    "font-[var(--font-landing-display)] text-3xl font-bold tracking-[-0.02em] text-[#E5E2E1]",

  body: "mt-1 text-sm text-[#D5C4AB]/80",

  topRow: "mb-4 flex items-center justify-between",

  subtleLink:
    "text-xs text-[#D5C4AB]/80 underline underline-offset-2 transition-colors hover:text-[#E5E2E1]",

  footerText: "mt-4 text-center text-xs text-[#D5C4AB]/70",

  footerLink:
    "text-[#D5C4AB] underline underline-offset-2 transition-colors hover:text-[#E5E2E1]",

  planBadge:
    "mt-3 inline-flex rounded-full border border-[#514532]/80 bg-[#1C1B1B] px-3 py-1 text-[11px] font-medium text-[#E5E2E1]",

  googleButton:
    "mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#514532]/80 bg-[#1C1B1B] px-4 text-sm font-medium text-[#E5E2E1] transition-colors hover:bg-[#2A2A2A] disabled:cursor-not-allowed disabled:opacity-60",

  divider: "mt-3 flex items-center gap-3 text-[11px] text-[#D5C4AB]/60",

  dividerLine: "h-px flex-1 bg-[#514532]/80",

  form: "mt-4 space-y-3",

  label:
    "mb-1 block text-[11px] font-medium uppercase tracking-[0.08em] text-[#D5C4AB]/70",

  field:
    "h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]",

  fieldCyanFocus:
    "h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]",

  fieldWithTrailing:
    "h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 pr-20 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]",

  fieldWithTrailingCyan:
    "h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 pr-20 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]",

  inlineAction:
    "text-[11px] font-medium text-[#D5C4AB]/80 transition-colors hover:text-[#E5E2E1]",

  primaryButton:
    "landing-cta w-full rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60",

  infoBox:
    "rounded-xl border border-[#514532]/80 bg-[#2A2A2A] px-3 py-2 text-xs text-[#E5E2E1]",

  errorBox:
    "rounded-xl border border-red-400/35 bg-red-500/10 px-3 py-2 text-xs text-red-200",

  successBox:
    "rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200",

  closeButton:
    "absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-lg text-[#D5C4AB]/70 transition-colors hover:bg-[#2A2A2A] hover:text-[#E5E2E1]",

  legalText: "block text-xs leading-relaxed text-[#D5C4AB]/80",

  legalRow: "flex items-start gap-2.5",

  legalCheckbox:
    "mt-0.5 h-4 w-4 rounded border-[#514532] bg-[#131313] accent-[#FFB800]",

  legalLink:
    "text-[#E5E2E1] underline underline-offset-2 transition-colors hover:text-[#FFDCA1]",
} as const;
