/**
 * Design Tokens - Origem Ads Dashboard
 *
 * Centralized design system values for consistency across components.
 * These values are referenced in CSS variables (--oa-*) and Tailwind classes.
 */

export const DESIGN_TOKENS = {
  // Border Radius Scale
  // Usage: Use consistently across components for visual hierarchy
  borderRadius: {
    sm: "0.75rem",    // 12px - buttons, small chips
    md: "1rem",       // 16px - inline cards, inputs
    lg: "1.5rem",     // 24px - section cards, panels
    xl: "2rem",       // 32px - hero cards, main sections
  } as const,

  // Shadow System
  // Single shadow recipe used throughout for consistent depth
  shadow: {
    // Primary card shadow - creates strong visual separation
    card: "0 26px 80px rgba(0, 0, 0, 0.34)",
    // Subtle hover state shadow (recommended for future use)
    subtle: "0 8px 20px rgba(0, 0, 0, 0.08)",
    // Depth for floating elements
    elevation: "0 12px 40px rgba(0, 0, 0, 0.12)",
  } as const,

  // Color Mixing Ratios
  // CSS color-mix() technique for sophisticated blending
  colorMix: {
    // Border colors: 75% color, 25% transparent
    border: "75%",
    // Surface tints: 82% surface, 18% black/white
    surface: "82%",
    // Soft glows: varying ratios for gradient backgrounds
    glow: {
      primary: "28%",    // Primary color in gradients
      secondary: "20%",  // Secondary/outline colors
    },
  } as const,

  // Spacing Scale
  // 8px-based scale for consistent rhythm
  spacing: {
    xs: "0.5rem",      // 8px
    sm: "0.75rem",     // 12px
    md: "1rem",        // 16px
    lg: "1.5rem",      // 24px
    xl: "2rem",        // 32px
    "2xl": "2.5rem",   // 40px
  } as const,

  // Touch Target Sizes (WCAG compliant)
  touchTarget: {
    minimum: "44px",   // WCAG minimum for touch devices
    comfortable: "48px", // Recommended for better UX
  } as const,

  // Typography Scale
  // Hierarchy for readability and visual structure
  typography: {
    heading: {
      h1: { size: "3.75rem", weight: 600 },   // 60px - page titles
      h2: { size: "2rem", weight: 600 },      // 32px - section titles
      h3: { size: "1.5rem", weight: 600 },    // 24px - subsection titles
      h4: { size: "1.125rem", weight: 500 },  // 18px - component titles
    },
    body: {
      lg: { size: "1rem", weight: 400, lineHeight: "1.75" },     // 16px body
      base: { size: "0.875rem", weight: 400, lineHeight: "1.625" }, // 14px
      sm: { size: "0.75rem", weight: 400, lineHeight: "1.5" },   // 12px
      xs: { size: "0.65rem", weight: 400, lineHeight: "1.5" },   // 10.4px
    },
    label: {
      size: "0.6875rem",  // 11px
      weight: 500,
      letterSpacing: "0.16em", // uppercase tracking
    },
  } as const,

  // Component-specific Padding/Margin
  // Derived from Tailwind spacing scale
  component: {
    button: {
      primary: { px: "1rem", py: "0.625rem" },   // px-4 py-2.5
      secondary: { px: "1rem", py: "0.625rem" }, // px-4 py-2.5
      tertiary: { px: "1rem", py: "0.5rem" },    // px-4 py-2
    },
    chip: {
      px: "0.75rem",     // px-3
      py: "0.625rem",    // py-2.5
    },
    card: {
      sm: "1rem",        // p-4
      md: "1.5rem",      // p-6
      lg: "2rem",        // p-8
    },
  } as const,

  // Breakpoints
  // Mobile-first responsive design
  breakpoints: {
    sm: "640px",    // Tablets
    md: "768px",    // Small tablets / large mobile
    lg: "1024px",   // Desktops
    xl: "1280px",   // Large desktops
  } as const,

  // Motion & Animation
  transition: {
    fast: "150ms",     // Hover effects, micro-interactions
    normal: "300ms",   // Standard transitions
    slow: "500ms",     // Page transitions
    easing: "all",     // Transition all properties (except color)
  } as const,

  // Interaction Effects
  interaction: {
    hover: {
      transform: "-translate-y-0.5",  // 2px lift
      brightness: "1.03",              // Slight brightening
    },
    active: {
      transform: "scale(0.99)",        // 1% compression
    },
  } as const,

  // Z-Index Scale
  // Stacking context management
  zIndex: {
    base: 0,
    dropdown: 10,
    sticky: 20,
    fixed: 30,
    modal: 40,
    tooltip: 50,
  } as const,
} as const;

/**
 * CSS Variables (--oa-* prefix)
 *
 * These are defined in the landing-theme and map to the tokens above.
 * Update in globals.css or theme configuration.
 */
export const CSS_VARIABLES = {
  // Primary Colors
  primary: "--oa-primary",
  primaryLight: "--oa-primary-light",
  amberSoft: "--oa-amber-soft",

  // Semantic Colors
  red: "--oa-red",
  redSoft: "--oa-red-soft",
  success: "--oa-success",
  warning: "--oa-warning",

  // Text Colors
  textPrimary: "--oa-text-primary",
  textSecondary: "--oa-text-secondary",
  textMuted: "--oa-text-muted",

  // Surface Colors
  surface: "--oa-surface",
  card: "--oa-card",
  bg: "--oa-bg",

  // Border Colors
  cardBorder: "--oa-card-border",
  outlineVariant: "--oa-outline-variant",

  // Shadow
  shadowCta: "--oa-shadow-cta",
} as const;

/**
 * Responsive Grid Breakpoints
 *
 * Applies to layouts that should change based on screen size.
 * Always start with mobile-first base styles, then add breakpoints.
 */
export const RESPONSIVE_PATTERNS = {
  // Header chips: 2 cols on mobile, 3 cols on tablet+
  summaryChips: "grid-cols-2 md:grid-cols-3",

  // KPI strip: should support horizontal scroll on mobile
  kpiStrip: "overflow-x-auto md:overflow-visible",

  // Main layout: stack on mobile, row on desktop
  heroLayout: "flex-col gap-4 lg:flex-row lg:items-end",

  // Tab buttons: always center, wrap on small screens
  tabList: "flex flex-wrap justify-center gap-2",
} as const;

/**
 * Implementation Checklist
 *
 * - [ ] Extract these tokens into CSS custom properties
 * - [ ] Create Tailwind theme configuration that references these tokens
 * - [ ] Update component styles to use token names instead of hardcoded values
 * - [ ] Add dark mode support by creating CSS variable overrides
 * - [ ] Document color contrast ratios for each semantic color in both light/dark
 * - [ ] Create component storybook entries that showcase each token
 * - [ ] Add ESLint rules to catch hardcoded colors/spacing not from tokens
 */
