import { navigationCopy } from "@/lib/copy/navigationCopy";

export type SiteNavItem = {
  href: string;
  label: string;
  aliases?: string[];
};

export type SiteQuickLink = {
  href: string;
  label: string;
  description: string;
};

export type HelpTopic = {
  title: string;
  description: string;
};

export const productPrimaryNav: SiteNavItem[] = [
  {
    href: "/dashboard",
    label: navigationCopy.primaryNav.dashboard,
  },
  {
    href: "/onboarding/integration",
    label: navigationCopy.primaryNav.integrations,
    aliases: ["/connect-ads", "/dashboard/ads"],
  },
  {
    href: "/onboarding",
    label: navigationCopy.primaryNav.activation,
    aliases: ["/setup", "/analyzing", "/onboarding"],
  },
  {
    href: "/dashboard/radar",
    label: navigationCopy.primaryNav.radar,
  },
  {
    href: "/help",
    label: navigationCopy.primaryNav.help,
  },
];

export const productSecondaryNav: SiteNavItem[] = [
  {
    href: "/pricing",
    label: navigationCopy.secondaryNav.plans,
  },
];

export const helpQuickLinks: SiteQuickLink[] = [
  {
    href: "/dashboard",
    label: navigationCopy.helpQuickLinks.dashboard.label,
    description: navigationCopy.helpQuickLinks.dashboard.description,
  },
  {
    href: "/onboarding/integration",
    label: navigationCopy.helpQuickLinks.integrations.label,
    description: navigationCopy.helpQuickLinks.integrations.description,
  },
  {
    href: "/dashboard/ads",
    label: navigationCopy.helpQuickLinks.metaFallback.label,
    description: navigationCopy.helpQuickLinks.metaFallback.description,
  },
  {
    href: "/onboarding",
    label: navigationCopy.helpQuickLinks.activation.label,
    description: navigationCopy.helpQuickLinks.activation.description,
  },
  {
    href: "/onboarding",
    label: navigationCopy.helpQuickLinks.onboarding.label,
    description: navigationCopy.helpQuickLinks.onboarding.description,
  },
  {
    href: "/pricing",
    label: navigationCopy.helpQuickLinks.plans.label,
    description: navigationCopy.helpQuickLinks.plans.description,
  },
];

export const helpTopics: HelpTopic[] = [...navigationCopy.helpTopics];
