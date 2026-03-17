"use client";

import { useEffect } from "react";
import type { SiteLocale } from "@/lib/locale";
import { trackPublicSiteEvent } from "@/lib/public-site-tracking";

type GuidedStep = {
  name: string;
  order: number;
};

type PublicPageInstrumentationProps = {
  page: string;
  section?: string;
  locale?: SiteLocale;
  isAuthenticated?: boolean;
  guidedStep?: GuidedStep;
};

type TrackableElement = HTMLElement & {
  dataset: DOMStringMap & {
    trackEvents?: string;
    trackSection?: string;
    trackCtaName?: string;
    trackPlanId?: string;
    trackPlanLabel?: string;
    trackEntryPoint?: string;
    trackSourceSection?: string;
    trackTargetPath?: string;
  };
};

function isTrackableEventName(
  value: string
): value is
  | "cta_clicked"
  | "plan_clicked"
  | "guided_diagnosis_started" {
  return value === "cta_clicked" || value === "plan_clicked" || value === "guided_diagnosis_started";
}

export default function PublicPageInstrumentation({
  page,
  section = "page",
  locale,
  isAuthenticated,
  guidedStep,
}: PublicPageInstrumentationProps) {
  useEffect(() => {
    trackPublicSiteEvent("page_viewed", {
      page,
      section,
      locale,
      isAuthenticated,
      targetPath: page,
    });

    if (guidedStep) {
      trackPublicSiteEvent("guided_flow_step_viewed", {
        page,
        section: "guided-flow",
        locale,
        isAuthenticated,
        targetPath: page,
        step_name: guidedStep.name,
        step_order: guidedStep.order,
      });
    }
  }, [guidedStep, isAuthenticated, locale, page, section]);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const element = target.closest("[data-track-events]") as TrackableElement | null;
      if (!element) {
        return;
      }

      const rawEvents = element.dataset.trackEvents
        ?.split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      if (!rawEvents?.length) {
        return;
      }

      for (const eventName of rawEvents) {
        if (!isTrackableEventName(eventName)) {
          continue;
        }

        trackPublicSiteEvent(eventName, {
          page,
          section: element.dataset.trackSection ?? section,
          locale,
          isAuthenticated,
          targetPath: element.dataset.trackTargetPath ?? null,
          cta_name: element.dataset.trackCtaName,
          plan_id: element.dataset.trackPlanId,
          plan_label: element.dataset.trackPlanLabel,
          entry_point: element.dataset.trackEntryPoint,
          source_section: element.dataset.trackSourceSection,
        });
      }
    }

    document.addEventListener("click", handleDocumentClick);

    return () => {
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [isAuthenticated, locale, page, section]);

  return null;
}
