"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export function QrCodeCard({
  slug,
  restaurantName,
  baseUrl,
}: {
  slug: string;
  restaurantName: string;
  baseUrl?: string;
}) {
  const [origin, setOrigin] = React.useState(baseUrl ?? "");
  const [dataUrl, setDataUrl] = React.useState<string>("");
  const [copiedType, setCopiedType] = React.useState<"nfc" | "qr" | null>(null);

  const nfcUrl = origin ? `${origin}/r/${slug}?src=nfc` : `/r/${slug}?src=nfc`;
  const qrUrl = origin ? `${origin}/r/${slug}?src=qr` : `/r/${slug}?src=qr`;

  React.useEffect(() => {
    const resolvedOrigin = baseUrl || window.location.origin;
    const targetQrUrl = `${resolvedOrigin}/r/${slug}?src=qr`;
    QRCode.toDataURL(targetQrUrl, {
      width: 512,
      margin: 2,
      color: { dark: "#18181b", light: "#ffffff" },
    })
      .then((url) => {
        setOrigin(resolvedOrigin);
        setDataUrl(url);
      })
      .catch(() => {});
  }, [baseUrl, slug]);

  async function copyUrl(value: string, type: "nfc" | "qr") {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  function downloadQr() {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${slug}-qr-menu.png`;
    link.click();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-center">
        <div className="h-36 w-36 shrink-0 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white p-2 flex items-center justify-center">
          {dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt={`QR code for ${restaurantName}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xs text-zinc-400">Generating QR...</span>
          )}
        </div>

        <div className="flex-1 w-full space-y-3 min-w-0">
          <div className="space-y-1">
            <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
              NFC Tag URL (Write once)
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-2 text-xs">
                {nfcUrl}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyUrl(nfcUrl, "nfc")}
              >
                {copiedType === "nfc" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
              QR Fallback URL
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-2 text-xs">
                {qrUrl}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyUrl(qrUrl, "qr")}
              >
                {copiedType === "qr" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={downloadQr}
              disabled={!dataUrl}
            >
              <Download className="h-3.5 w-3.5" />
              Download QR PNG
            </Button>
            <a href={`/r/${slug}`} target="_blank" rel="noopener noreferrer">
              <Button type="button" size="sm" variant="outline">
                <ExternalLink className="h-3.5 w-3.5" />
                Open Menu
              </Button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
