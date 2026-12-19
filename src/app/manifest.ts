import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const icon = (size: number, file: string, purpose: "any" | "maskable") => ({
    src: `/icons/${file}`,
    sizes: `${size}x${size}`,
    type: "image/png",
    purpose,
  });
  return {
    name: "EquipCare",
    short_name: "EquipCare",
    description: "Medical equipment maintenance tracker for hospitals",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f766e",
    icons: [icon(192, "icon-192.png", "any"), icon(512, "icon-512.png", "any"), icon(512, "maskable-512.png", "maskable")],
    shortcuts: [{ name: "Scan a label", url: "/scan" }],
  };
}
