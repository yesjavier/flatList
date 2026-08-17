import { ImageResponse } from "next/og";
import { IconGlyph } from "@/lib/icon-glyph";

// Maskable icons get cropped to a circle on Android, so the mark sits inside
// the safe zone with noticeably more padding than the plain icon.
export function GET() {
  return new ImageResponse(<IconGlyph pad={150} />, {
    width: 512,
    height: 512,
  });
}
