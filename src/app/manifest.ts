import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FlatList",
    short_name: "FlatList",
    description:
      "One grocery list for the whole flat. Scan the ticket when you get home and it works out who owes what.",
    start_url: "/list",
    display: "standalone",
    background_color: "#eef0f6",
    theme_color: "#1b3fcc",
    orientation: "portrait",
    lang: "es",
    categories: ["shopping", "productivity", "food"],
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon-maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Add an item", url: "/list?add=1" },
      { name: "Scan a ticket", url: "/scan" },
      { name: "Who owes what", url: "/balance" },
    ],
  };
}
