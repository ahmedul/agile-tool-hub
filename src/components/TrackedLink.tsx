"use client";

import Link, { type LinkProps } from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { trackEvent } from "@/lib/analytics";

interface TrackedLinkProps extends LinkProps {
  children: ReactNode;
  label: string;
  className?: string;
  eventName?: string;
  eventParams?: Record<string, string | number | boolean>;
  download?: string | boolean;
}

export default function TrackedLink({
  children,
  label,
  className,
  eventName = "content_cta_click",
  eventParams,
  ...linkProps
}: TrackedLinkProps) {
  const link = useRef<HTMLAnchorElement>(null);
  const isPack = typeof linkProps.href === "string" && linkProps.href.split("#", 1)[0] === "/packs/jira-agile-starter-pack";
  const surface = eventParams?.surface;
  const placement = eventParams?.placement;
  const templateSlug = eventParams?.template_slug;

  useEffect(() => {
    const element = link.current;
    if (!isPack || !element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(entry => entry.intersectionRatio >= 0.5)) return;
      observer.disconnect();
      trackEvent("starter_pack_impression", {
        product: "jira_agile_starter_pack", surface, placement,
        ...(templateSlug && { template_slug: templateSlug }),
      });
    }, { threshold: 0.5 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [isPack, surface, placement, templateSlug]);

  return (
    <Link
      {...linkProps}
      ref={link}
      className={className}
      onClick={() =>
        trackEvent(eventName, {
          label,
          href: typeof linkProps.href === "string" ? linkProps.href : "internal",
          ...(isPack && { product: "jira_agile_starter_pack" }),
          ...eventParams,
        })
      }
    >
      {children}
    </Link>
  );
}
