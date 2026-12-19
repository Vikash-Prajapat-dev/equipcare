import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { refuseInDemo } from "@/lib/demo";
import { FormError } from "@/lib/errors";

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
/** Room for the photo plus the form's other fields. */
export const MAX_PHOTO_BODY = MAX_PHOTO_BYTES + 100_000;

const types = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" } as const;
type Extension = keyof typeof types;

const uploadDir = () => process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");

/** The file type from its first bytes. The name and MIME type a browser sends prove nothing. */
export function imageExtension(bytes: Uint8Array): Extension | null {
  const starts = (at: number, signature: number[]) => signature.every((b, i) => bytes[at + i] === b);
  if (starts(0, [0xff, 0xd8, 0xff])) return "jpg";
  if (starts(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts(0, [0x52, 0x49, 0x46, 0x46]) && starts(8, [0x57, 0x45, 0x42, 0x50])) return "webp";
  return null;
}

/** True for a form field that holds a chosen file. */
export function isPhoto(value: FormDataEntryValue | null): value is File {
  return value instanceof File && value.size > 0;
}

const isPdf = (bytes: Uint8Array) => [0x25, 0x50, 0x44, 0x46, 0x2d].every((b, i) => bytes[i] === b); // "%PDF-"

/** Checks and stores a photo, returning the address it is served from. */
export function savePhoto(file: File): Promise<string> {
  return save(file, imageExtension, "bad_photo");
}

/** A service report is a PDF or a photo of the paper. */
export function saveReport(file: File): Promise<string> {
  return save(file, (bytes) => (isPdf(bytes) ? "pdf" : imageExtension(bytes)), "bad_report");
}

async function save(file: File, detect: (bytes: Uint8Array) => Extension | null, refusal: string): Promise<string> {
  // A public demo must not host strangers' files, and Vercel has no disk for them.
  refuseInDemo();
  if (file.size > MAX_PHOTO_BYTES) throw new FormError("photo_too_large");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const extension = detect(bytes);
  if (!extension) throw new FormError(refusal);
  const name = `${randomBytes(16).toString("hex")}.${extension}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), name), bytes, { flag: "wx" });
  return `/api/uploads/${name}`;
}

/** Only names this file makes are accepted, so no path can be smuggled in. */
export async function readPhoto(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  const match = /^[0-9a-f]{32}\.(jpg|png|webp|pdf)$/.exec(name);
  if (!match) return null;
  try {
    return { bytes: await readFile(path.join(uploadDir(), name)), type: types[match[1] as Extension] };
  } catch {
    return null;
  }
}
