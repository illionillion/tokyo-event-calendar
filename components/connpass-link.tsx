"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { trackConnpassClick } from "@/lib/analytics-client";

type ConnpassLinkProps = ComponentPropsWithoutRef<"a"> & {
  eventId: string;
  eventUrl: string;
  children: ReactNode;
};

/** 外部 connpass リンク。計測は sendBeacon のみで遷移を遅らせない。 */
export function ConnpassLink({ eventId, eventUrl, onClick, children, ...rest }: ConnpassLinkProps) {
  return (
    <a
      {...rest}
      href={eventUrl}
      onClick={(event) => {
        trackConnpassClick(eventId, eventUrl);
        onClick?.(event);
      }}
    >
      {children}
    </a>
  );
}
