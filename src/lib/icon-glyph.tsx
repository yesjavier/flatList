/**
 * The app mark: a list on a tile, with the top line flagged citron.
 *
 * Rendered through satori (`next/og`), which only lays out flex — every
 * element here needs an explicit display, and there is no CSS shorthand
 * inheritance to lean on.
 */
export function IconGlyph({ pad }: { pad: number }) {
  const bars: Array<{ w: string; fill: string }> = [
    { w: "62%", fill: "#d4f53c" },
    { w: "88%", fill: "#eef0f6" },
    { w: "48%", fill: "#8b9cd8" },
    { w: "72%", fill: "#8b9cd8" },
  ];

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        background: "#1b3fcc",
        padding: pad,
      }}
    >
      {bars.map((bar, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            width: bar.w,
            height: 46,
            marginBottom: i === bars.length - 1 ? 0 : 30,
            borderRadius: 23,
            background: bar.fill,
          }}
        />
      ))}
    </div>
  );
}
