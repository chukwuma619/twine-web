"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function DownloadError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="top" className="flex-1">
      <div className="shell py-14 sm:py-20 lg:py-24">
        <h1 className="display">
          <span className="block">The release</span>
          <span className="block">list is down.</span>
        </h1>
        <p className="lede mt-6">
          GitHub hosts the downloads. The list did not load. You can open the
          latest release there.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Button
            nativeButton={false}
            render={
              <a
                href="https://github.com/chukwuma619/twine_app/releases/latest"
                target="_blank"
                rel="noreferrer"
              />
            }
            size="lg"
          >
            Latest release
          </Button>
          <Button variant="outline" size="lg" onClick={() => retry()}>
            Try again
          </Button>
        </div>
      </div>
    </main>
  );
}
