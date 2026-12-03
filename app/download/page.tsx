import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { PlatformCard, type Platform } from "@/components/platform-card";
import {
  getLatestRelease,
  type Release,
  type ReleaseAsset,
} from "@/lib/release";

export const metadata: Metadata = {
  title: "Download",
  description:
    "Download Twine for macOS, Windows, Linux, and Android. The desk runs in the app. There is no iPhone or iPad app.",
};

const quietLink =
  "font-sans text-sm font-semibold tracking-tight text-ink-soft underline decoration-ink/20 underline-offset-4 transition-colors hover:text-cord hover:decoration-cord focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-cord";

const platforms: {
  id: Platform;
  title: string;
  requirement: string;
  steps: string;
}[] = [
  {
    id: "macos",
    title: "macOS",
    requirement: "macOS 12 or newer",
    steps:
      "Open the disk image and drag Twine into Applications. Right-click Twine and choose Open. If macOS still blocks it, open System Settings, Privacy & Security, and choose Open Anyway. This build is not signed by Apple.",
  },
  {
    id: "windows",
    title: "Windows",
    requirement: "Windows 10 or 11, 64-bit",
    steps:
      'Unzip the whole folder and run twine.exe from inside it. Moving only the exe will not start the app. If Windows shows "Windows protected your PC", choose More info, then Run anyway.',
  },
  {
    id: "linux",
    title: "Linux",
    requirement: "Linux desktop, 64-bit",
    steps:
      "Unpack the archive and run the binary inside it. A desktop install needs GTK 3 and a keyring. On Ubuntu: sudo apt install libgtk-3-0 libsecret-1-0 gnome-keyring.",
  },
  {
    id: "android",
    title: "Android",
    requirement: "Android phone",
    steps:
      "Open the file on the phone. If Android asks, allow install from this source.",
  },
];

export default async function DownloadPage() {
  const release = await getLatestRelease();
  const published = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(release.publishedAt));

  return (
    <main id="top" className="flex-1">
      <div className="shell">
        <section className="py-14 sm:py-20 lg:py-24">
          <h1 className="display">
            <span className="block">Download</span>
            <span className="block">Twine.</span>
          </h1>
          <p className="lede mt-6">
            The desk runs in the app. macOS, Windows, Linux, and Android.
            There is no iPhone or iPad app.
          </p>
          <p className="mt-8 flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <span className="font-mono text-xs text-ink-mid">
              {release.name}
              <span className="text-strand"> · </span>
              {published}
            </span>
            <a
              href={release.page}
              target="_blank"
              rel="noreferrer"
              className={quietLink}
            >
              Release notes
            </a>
          </p>
          <ul className="mt-12 grid gap-4 lg:grid-cols-2">
            {platforms.map((platform) => {
              const asset = assetFor(release, platform.id);
              return (
                <PlatformCard key={platform.id} platform={platform.id}>
                  <h2 className="mt-4 font-display text-3xl font-normal tracking-[-0.04em]">
                    {platform.title}
                  </h2>
                  <p className="mt-2 font-sans text-sm text-ink-soft">
                    {platform.requirement}
                  </p>
                  <p className="mt-5 font-sans text-sm leading-relaxed text-ink-mid">
                    {platform.steps}
                  </p>
                  {platform.id === "linux" ? (
                    <pre className="mt-4 overflow-x-auto border border-rule bg-cloth px-3 py-3 font-mono text-xs leading-relaxed text-ink-mid">
                      <code>
                        {`tar -xzf ${asset?.name ?? `Twine-${release.version}-linux-x64.tar.gz`}\n./Twine/twine`}
                      </code>
                    </pre>
                  ) : null}
                  <DownloadFile asset={asset} title={platform.title} />
                </PlatformCard>
              );
            })}
          </ul>
        </section>

        <section className="section">
          <p className="eyebrow">After you install</p>
          <h2 className="section-title">The account stays on the device.</h2>
          <p className="lede mt-5">
            A newer release replaces the app. The Nostr account stays in the
            system key store. Twine does not keep another copy of the secret.
          </p>
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
            <a
              href="https://github.com/chukwuma619/twine_app"
              target="_blank"
              rel="noreferrer"
              className={quietLink}
            >
              App source
            </a>
            <a
              href="https://github.com/chukwuma619/twine_app/releases"
              target="_blank"
              rel="noreferrer"
              className={quietLink}
            >
              Older builds
            </a>
          </p>
        </section>
      </div>
    </main>
  );
}

function DownloadFile({
  asset,
  title,
}: {
  asset: ReleaseAsset | undefined;
  title: string;
}) {
  if (!asset) {
    return (
      <p className="mt-auto pt-8 font-sans text-sm text-ink-soft">
        This release has no {title} file.
      </p>
    );
  }

  return (
    <div className="mt-auto pt-8">
      <p className="font-mono text-xs text-ink-soft">
        {asset.name}
        <span className="text-strand"> · </span>
        {formatSize(asset.size)}
      </p>
      <Button
        nativeButton={false}
        render={<a href={asset.url} />}
        className="mt-4 w-full"
      >
        Download
        <span className="sr-only"> for {title}</span>
      </Button>
    </div>
  );
}

function assetFor(release: Release, platform: Platform) {
  return release.assets.find((asset) => matches(platform, asset.name));
}

function matches(platform: Platform, name: string): boolean {
  switch (platform) {
    case "macos":
      return name.endsWith("-macos.dmg");
    case "windows":
      return name.endsWith("-windows-x64.zip");
    case "linux":
      return name.endsWith("-linux-x64.tar.gz");
    case "android":
      return name.endsWith("-android.apk");
    default: {
      const exhaustive: never = platform;
      return exhaustive;
    }
  }
}

function formatSize(bytes: number) {
  const megabytes = bytes / (1024 * 1024);
  const digits = megabytes >= 10 ? 0 : 1;
  return `${megabytes.toFixed(digits)} MB`;
}
