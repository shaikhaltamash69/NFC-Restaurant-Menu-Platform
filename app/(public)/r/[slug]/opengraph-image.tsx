import { ImageResponse } from "next/og";
import { getPublicMenuBySlug } from "@/lib/menu-data";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default async function OpenGraphImage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const result = await getPublicMenuBySlug(slug);

  const name =
    result.kind === "ok" ? result.data.restaurant.name : "TapMenu Digital Menu";
  const subtitle =
    result.kind === "ok"
      ? [
          result.data.restaurant.cuisine?.slice(0, 3).join(" • "),
          result.data.restaurant.city,
        ]
          .filter(Boolean)
          .join("  |  ")
      : "Scan or tap NFC to view live menu";
  const accent =
    result.kind === "ok"
      ? result.data.restaurant.theme?.primary || "#c2410c"
      : "#c2410c";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#18181b",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: accent,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "26px",
              fontWeight: 800,
              color: "#ffffff",
            }}
          >
            TM
          </div>
          <span style={{ fontSize: "24px", color: "#a1a1aa", fontWeight: 600 }}>
            TapMenu Digital Menu
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "64px", fontWeight: 800, lineHeight: 1.1 }}>
            {name}
          </div>
          {subtitle && (
            <div style={{ fontSize: "28px", color: "#d4d4d8" }}>{subtitle}</div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #27272a",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#a1a1aa",
          }}
        >
          <span>Live Prices (INR) • Veg / Non-Veg • Active Offers</span>
          <span style={{ color: accent, fontWeight: 700 }}>/r/{slug}</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
