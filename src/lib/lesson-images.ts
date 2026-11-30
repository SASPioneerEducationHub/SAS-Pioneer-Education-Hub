import "server-only";

import {
  LESSON_IMAGE_MAX_BYTES,
  LESSON_IMAGE_MAX_COUNT,
  LESSON_IMAGES_MAX_TOTAL_BYTES,
} from "@/lib/lesson-content";

const imageSignatures = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
} as const;

export type StoredNoteImage = {
  mimeType: keyof typeof imageSignatures;
  bytes: Buffer;
};

export type ParsedInlineImages = {
  images: StoredNoteImage[];
  totalBytes: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseInlineImageDataUrls(
  value: unknown,
): ParsedInlineImages | null {
  let dataUrls: unknown = value;
  if (typeof value === "string") {
    try {
      dataUrls = JSON.parse(value);
    } catch {
      return null;
    }
  }

  if (dataUrls === null || dataUrls === undefined) dataUrls = [];
  if (
    !Array.isArray(dataUrls) ||
    !dataUrls.every((url) => typeof url === "string") ||
    dataUrls.length > LESSON_IMAGE_MAX_COUNT
  ) {
    return null;
  }

  const images: StoredNoteImage[] = [];
  let totalBytes = 0;
  for (const dataUrl of dataUrls) {
    const match =
      /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
        dataUrl,
      );
    if (!match) return null;

    const mimeType = match[1] as keyof typeof imageSignatures;
    const bytes = Buffer.from(match[2], "base64");
    if (
      bytes.length === 0 ||
      bytes.length > LESSON_IMAGE_MAX_BYTES ||
      bytes.toString("base64") !== match[2] ||
      !imageSignatures[mimeType].every((byte, index) => bytes[index] === byte)
    ) {
      return null;
    }
    if (
      mimeType === "image/webp" &&
      (bytes.length < 12 ||
        bytes.toString("ascii", 8, 12) !== "WEBP" ||
        bytes.readUInt32LE(4) + 8 > bytes.length)
    ) {
      return null;
    }

    totalBytes += bytes.length;
    if (totalBytes > LESSON_IMAGES_MAX_TOTAL_BYTES) return null;
    images.push({ mimeType, bytes });
  }

  return { images, totalBytes };
}

function asBytes(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value;
  if (
    isRecord(value) &&
    "toUint8Array" in value &&
    typeof value.toUint8Array === "function"
  ) {
    const bytes: unknown = value.toUint8Array();
    return bytes instanceof Uint8Array ? bytes : null;
  }
  return null;
}

export function storedNoteImagesToDataUrls(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error("Stored note images have an invalid format.");
  }

  return value.map((image) => {
    if (!isRecord(image) || typeof image.mimeType !== "string") {
      throw new Error("Stored note image metadata is invalid.");
    }
    if (
      image.mimeType !== "image/jpeg" &&
      image.mimeType !== "image/png" &&
      image.mimeType !== "image/webp"
    ) {
      throw new Error("Stored note image type is invalid.");
    }
    const bytes = asBytes(image.bytes);
    if (!bytes || bytes.length === 0) {
      throw new Error("Stored note image bytes are invalid.");
    }
    return `data:${image.mimeType};base64,${Buffer.from(bytes).toString("base64")}`;
  });
}
