"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { QrBlock } from "@/components/ui/QrBlock";

// "Your booking page" in Settings (spec 3.2): the link, Copy link, and a printable QR code.
export function BookingPageLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. plain http on a phone): the link is still on screen to copy by hand.
    }
  }

  return (
    <div className="flex max-w-[560px] flex-col gap-4">
      <p className="break-all text-body">
        <a href={url} className="underline">
          {url}
        </a>
      </p>
      <Button variant="secondary" onClick={copy}>
        {copied ? "Copied" : "Copy link"}
      </Button>
      <QrBlock value={url} caption="Print this and put it by your door or counter." />
    </div>
  );
}
