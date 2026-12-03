import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TapMenu — NFC Digital Restaurant Menus",
    short_name: "TapMenu",
    description:
      "Tap an NFC card or scan QR to view live restaurant menus, prices, and offers.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f7",
    theme_color: "#c2410c",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
