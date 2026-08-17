"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { STORES } from "@/lib/types";
import { Button, ErrorNote, Field, Select, Spinner, Stamp } from "@/components/ui";

/**
 * Long edge the photo is reduced to before upload.
 *
 * Till print is small and low contrast, so this stays high — but not higher:
 * Claude tops out at 2576px on the long edge and bills by pixel area, so
 * anything beyond this costs tokens without adding legibility.
 */
const MAX_EDGE = 2000;
const JPEG_QUALITY = 0.85;

async function downscale(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));

  if (scale === 1 && file.size < 4 * 1024 * 1024) {
    bitmap.close();
    return file;
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
  );
  return blob ?? file;
}

type Stage = "idle" | "preparing" | "reading";

export function ScanCapture() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [store, setStore] = useState("");
  const [preview, setPreview] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setStage("preparing");
    setPreview(URL.createObjectURL(file));

    try {
      const image = await downscale(file);
      setStage("reading");

      const body = new FormData();
      body.append("image", image, "ticket.jpg");
      if (store) body.append("store", store);

      const response = await fetch("/api/receipt", { method: "POST", body });
      const payload = await response.json();

      if (!response.ok) {
        setStage("idle");
        setError(payload.error ?? "Could not read that ticket.");
        return;
      }

      router.push(`/tickets/${payload.tripId}`);
    } catch {
      setStage("idle");
      setError(
        "Something went wrong sending the photo. Check your connection and try again.",
      );
    }
  }

  const busy = stage !== "idle";

  return (
    <div>
      <Field label="Where from" hint="Optional — helps price history stay tidy.">
        <Select
          value={store}
          onChange={(e) => setStore(e.target.value)}
          disabled={busy}
        >
          <option value="">Read it from the ticket</option>
          {STORES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </Field>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />

      {preview ? (
        <div className="mt-5 overflow-hidden rounded-2xl bg-surface shadow-tile">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="The ticket you photographed"
            className="max-h-72 w-full object-contain"
          />
        </div>
      ) : null}

      <Button
        onClick={() => inputRef.current?.click()}
        size="lg"
        disabled={busy}
        className="mt-5 w-full"
      >
        {busy ? <Spinner /> : null}
        {stage === "preparing"
          ? "Preparing the photo"
          : stage === "reading"
            ? "Reading the ticket"
            : preview
              ? "Take another photo"
              : "Photograph the ticket"}
      </Button>

      {stage === "reading" ? (
        <p className="mt-3 text-center text-[13px] text-slate">
          This takes a few seconds. Creased tickets get a second, closer read.
        </p>
      ) : null}

      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      <div className="mt-8">
        <Stamp>For a clean read</Stamp>
        <ul className="mt-2 space-y-1.5 text-[14px] leading-relaxed text-slate">
          <li>Flatten the ticket and shoot straight down.</li>
          <li>Get the whole strip in frame, including the total.</li>
          <li>Bright, even light — avoid your own shadow across it.</li>
        </ul>
      </div>
    </div>
  );
}
