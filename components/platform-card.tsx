"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { cn } from "cn";

export type Platform = "macos" | "windows" | "linux" | "android";

function subscribe() {
  return () => {};
}

function currentPlatform(): Platform | null {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return null;
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return null;
  if (/Windows/i.test(ua)) return "windows";
  if (/Macintosh|Mac OS X/i.test(ua)) return "macos";
  if (/Linux/i.test(ua)) return "linux";
  return null;
}

export function PlatformCard({
  platform,
  children,
}: {
  platform: Platform;
  children: ReactNode;
}) {
  const current = useSyncExternalStore(subscribe, currentPlatform, () => null);
  const here = current === platform;

  return (
    <li
      id={platform}
      className={cn(
        "flex h-full scroll-mt-[calc(var(--spacing-header)+0.75rem)] flex-col bg-cloth-2 p-6 sm:p-8",
        here ? "border border-white" : "border border-rule",
      )}
    >
      <p
        className="h-4 font-sans text-xs font-bold tracking-[0.08em] text-cord uppercase"
        aria-hidden={here ? undefined : true}
      >
        {here ? "This computer" : ""}
      </p>
      {children}
    </li>
  );
}
