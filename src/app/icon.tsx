import { ImageResponse } from "next/og";
import { IconGlyph } from "@/lib/icon-glyph";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<IconGlyph pad={96} />, size);
}
