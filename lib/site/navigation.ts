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
    aliases: ["/dashboard/radar"],
  },
  {
    href: "/setup",
    label: navigationCopy.primaryNav.activation,
    aliases: ["/setup", "/analyzing", "/preview", "/paywall", "/onboarding"],
  },
  {
    href: "/connect-ads",
    label: navigationCopy.primaryNav.integrations,
    aliases: ["/connect-ads", "/onboarding/integration"],
  },
  {
    href: "/dashboard/whatsapp-links",
    label: navigationCopy.primaryNav.whatsappLinks,
    aliases: ["/dashboard/whatsapp-links", "/dashboard/ads"],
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
  {
    href: "/dashboard/account",
    label: navigationCopy.secondaryNav.account,
  },
];

export const helpQuickLinks: SiteQuickLink[] = [
  {
    href: "/dashboard",
    label: navigationCopy.helpQuickLinks.dashboard.label,
    description: navigationCopy.helpQuickLinks.dashboard.description,
  },
  {
    href: "/connect-ads",
    label: navigationCopy.helpQuickLinks.integrations.label,
    description: navigationCopy.helpQuickLinks.integrations.description,
  },
  {
    href: "/dashboard/whatsapp-links",
    label: navigationCopy.helpQuickLinks.metaFallback.label,
    description: navigationCopy.helpQuickLinks.metaFallback.description,
  },
  {
    href: "/setup",
    label: navigationCopy.helpQuickLinks.activation.label,
    description: navigationCopy.helpQuickLinks.activation.description,
  },
  {
    href: "/preview",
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
