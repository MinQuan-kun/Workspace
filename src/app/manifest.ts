import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ikkun - workspace",
    short_name: "Ikkun - workspace",
    description:
      "Interactive 3D desk setup & Windows-style developer portfolio of Nguyen Huu Minh Quan (Ikkun).",
    start_url: "/en/3d",
    display: "standalone",
    background_color: "#080910",
    theme_color: "#7856c9",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/images/character/avatar.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
