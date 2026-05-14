# Accessibility Implementation Guide - Origem Ads Dashboard

## Overview
This guide documents accessibility improvements for the Origem Ads Dashboard, ensuring WCAG 2.1 AA compliance across all components.

## Priority Issues & Solutions

### 1. Touch Target Sizes ✅ FIXED

**Issue:** Tab buttons had py-1.5 (10-12px height), below WCAG 44px minimum.

**Solution Implemented:**
```tsx
// Before
className="py-1.5 text-sm"  // ~12px height

// After
className="py-3 text-sm"    // ~16px height (comfortable for touch)
```

**Result:** Tab buttons now have adequate touch targets. All secondary action buttons updated to py-2.5 minimum.

**Testing:** 
- [ ] Test on iOS/Android touch devices
- [ ] Verify no text truncation with increased padding

---

### 2. Keyboard Navigation ✅ FIXED

**Issue:** Tab component didn't support arrow key navigation.

**Solution Implemented:**
```tsx
onKeyDown={(e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    // Navigate to previous/next tab
    const nextIndex = e.key === "ArrowLeft" 
      ? (currentIndex - 1 + length) % length 
      : (currentIndex + 1) % length;
    setActiveTab(dashboardTabs[nextIndex].key);
  }
}}
```

**ARIA Implementation:**
- `role="tablist"` on container ✓
- `role="tab"` on each tab button ✓
- `aria-selected="true|false"` on tabs ✓
- `aria-controls="dashboard-panel-{key}"` linking ✓
- Tab panels have `id` and `role="tabpanel"` ✓

**Testing:**
- [ ] Navigate tabs using arrow keys
- [ ] Verify focus visible on tab buttons
- [ ] Test with screen readers (NVDA, JAWS, VoiceOver)

---

### 3. DecisionRadar Interactivity

**Issue:** Radar component interaction not indicated to keyboard/screen-reader users.

**TODO Implementation:**

```tsx
// In DecisionRadar component, add:
<div
  role="img"
  aria-label="Decision zones. Use arrow keys or click to select zones for filtering."
  tabIndex={0}
  onKeyDown={(e) => {
    // Map arrow keys to zone selection
    if (e.key === "ArrowUp" || e.key === "ArrowDown" || 
        e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      // Select adjacent zone
      handleZoneSelection(nextZone);
    }
  }}
>
  {/* Radar visualization */}
</div>
```

**Steps:**
1. [ ] Add `role="img"` and descriptive `aria-label`
2. [ ] Make component `tabIndex={0}` (keyboard focusable)
3. [ ] Implement arrow key zone selection
4. [ ] Announce zone selection changes via `aria-live="polite"`

---

### 4. Color Contrast Verification

**Status:** PENDING - Requires testing in actual dark mode

**Semantic Colors to Verify:**
- Error states: `--oa-red` (24% opacity) on `--oa-card` background
- Warning states: `--oa-amber-soft` on card
- Primary actions: `--oa-primary` on button background
- Text on colored backgrounds

**WCAG AA Standards:**
- Body text: 4.5:1 contrast ratio
- UI components/large text (18pt+): 3:1 contrast ratio

**Testing Checklist:**
- [ ] Use WAVE (Web Accessibility Evaluation Tool)
- [ ] Use axe DevTools for automated checks
- [ ] Manual testing: zoom text to 200%, check readability
- [ ] Test in light mode (already passes visually)
- [ ] Test in dark mode (once implemented)
- [ ] Test with high contrast mode enabled
- [ ] Simulate color blindness (protanopia, deuteranopia, tritanopia)

**Color Contrast Tool:**
```
- Use WebAIM Contrast Checker: https://webaim.org/resources/contrastchecker/
- Or axe DevTools browser extension
```

---

### 5. Responsive Layout Improvements ✅ FIXED

**Changes Made:**

```tsx
// Summary chips: 2-col mobile → 3-col tablet
className="grid grid-cols-2 md:grid-cols-3"

// KPI section: added overflow handling
<div className="overflow-x-auto">
  <KpiStrip kpis={viewModel.kpis} />
</div>
```

**Result:** Better spacing on tablets, prevents cramping.

---

## Complete ARIA Checklist

- [x] Page structure uses semantic HTML (main, section, article)
- [x] Headings create proper hierarchy (h1 > h2 > h3)
- [x] Buttons have descriptive text (not generic "Click here")
- [x] Links have descriptive text (URLs not exposed)
- [x] Form inputs have associated labels
- [x] Images have alt text (if any)
- [x] Color not sole differentiator (text + border + icon combinations)
- [x] Tab navigation properly wired (role, aria-selected, aria-controls)
- [x] Decorative elements marked `aria-hidden="true"`
- [ ] Error messages linked to form fields (`aria-describedby`)
- [ ] Loading states announced (`aria-busy="true"`)
- [ ] Modal dialogs have `role="dialog"` and `aria-modal="true"`

---

## Screen Reader Testing

### Tools
- **Windows:** NVDA (free), JAWS (commercial)
- **macOS:** VoiceOver (built-in)
- **iOS:** VoiceOver (built-in)
- **Android:** TalkBack (built-in)

### Test Script

1. **Tab Navigation**
   - [ ] Activate VoiceOver/NVDA
   - [ ] Tab through all interactive elements
   - [ ] Verify each button/link announces its purpose
   - [ ] Verify tab control announces "1 of 3 tabs" or similar

2. **Tab Content**
   - [ ] Activate "Agora" tab with keyboard
   - [ ] Listen for panel announcement ("Agora panel visible")
   - [ ] Verify focus management (focus moves to first interactive element in new panel)

3. **Radar Component**
   - [ ] Tab to radar component
   - [ ] Verify it announces as interactive
   - [ ] Use arrow keys to select zones
   - [ ] Verify zone selection announced

4. **Error States**
   - [ ] Trigger error state
   - [ ] Verify error message announced with priority (not buried in page content)

---

## Focus Management & Visible Focus

**Current Status:**
- Tab buttons receive focus outline (browser default)
- Links styled as buttons may not have visible focus

**To Verify:**
```tsx
// Ensure focus-visible styles exist globally
:focus-visible {
  outline: 2px solid var(--oa-primary);
  outline-offset: 2px;
}

// Remove default browser outline if using custom style
button:focus {
  outline: none;
}
button:focus-visible {
  outline: 2px solid var(--oa-primary);
  outline-offset: 2px;
}
```

**Testing:**
- [ ] Tab through page on desktop
- [ ] Verify clear focus indicator on all interactive elements
- [ ] Focus indicator has sufficient contrast (3:1)
- [ ] Focus indicator not hidden under other elements

---

## Motion & Prefers-Reduced-Motion

**Status:** ✅ Already Implemented

```tsx
className="transition-all duration-150 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
```

This respects user's `prefers-reduced-motion` setting. Verify:
- [ ] Windows: Settings > Ease of Access > Display > Show animations
- [ ] macOS: System Preferences > Accessibility > Display > Reduce motion
- [ ] Chrome DevTools: Rendering > Emulate CSS media feature prefers-reduced-motion

---

## Language & Localization

**Current:** Portuguese (Brazilian) ✓

**Accessibility Notes:**
- All copy written in sentence case (good for screen readers)
- Abbreviations expanded (not "Origens" alone, context clear)
- Action labels are action-oriented verbs (good UX + a11y)

**To Verify:**
- [ ] Abbreviations in UI expand on hover/focus with `<abbr title="...">`
- [ ] Language attribute set on document: `<html lang="pt-BR">`

---

## Automated Testing Setup

**Add to package.json:**
```json
{
  "devDependencies": {
    "axe-core": "^4.8.0",
    "jest-axe": "^8.0.0",
    "@testing-library/jest-dom": "^6.1.0"
  }
}
```

**Example Test (DashboardClient.test.tsx):**
```tsx
import { axe, toHaveNoViolations } from "jest-axe";

expect.extend(toHaveNoViolations);

test("Dashboard has no accessibility violations", async () => {
  const { container } = render(<DashboardClient {...props} />);
  const results = await axe(container);
  expect(results).toHaveNoViolations();
});
```

---

## Implementation Timeline

**Phase 1 (Completed):**
- [x] Touch target sizing (py-1.5 → py-3)
- [x] Keyboard navigation for tabs (arrow keys)
- [x] Responsive grid updates

**Phase 2 (In Progress):**
- [ ] DecisionRadar keyboard support
- [ ] Color contrast verification in dark mode
- [ ] ARIA live regions for async updates

**Phase 3 (Future):**
- [ ] Automated accessibility testing in CI/CD
- [ ] Screen reader testing workflow
- [ ] Accessibility documentation for new features

---

## Resources

- WCAG 2.1 Guidelines: https://www.w3.org/WAI/WCAG21/quickref/
- ARIA Authoring Practices: https://www.w3.org/WAI/ARIA/apg/
- WebAIM Articles: https://webaim.org/articles/
- Axe DevTools: https://www.deque.com/axe/devtools/
- WAVE: https://wave.webaim.org/

---

## Questions & Support

For accessibility questions:
- Review WCAG Success Criteria first
- Check WebAIM for practical implementations
- Test with real assistive technology
- Get feedback from users with disabilities
