import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Metal",
    short_name: "Metal",
    start_url: "/",
    display: "standalone",
    background_color: "#0d0c0c",
    theme_color: "#0d0c0c",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
