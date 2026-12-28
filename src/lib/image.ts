import "server-only";

export const MAX_PHOTO_BYTES = 300 * 1024;

/** Reads an uploaded image file. Checks the real bytes, not the name or the claimed type. */
export async function readImage(file: FormDataEntryValue | null, maxBytes = MAX_PHOTO_BYTES): Promise<{ buf: Buffer; type: string } | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > maxBytes) throw new Error("That picture is too large. Please pick a smaller one.");
  const buf = Buffer.from(await file.arrayBuffer());
  const type =
    buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "image/jpeg"
    : buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ? "image/png"
    : buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP" ? "image/webp"
    : null;
  if (!type) throw new Error("Only JPEG, PNG or WebP pictures are accepted.");
  return { buf, type };
}

export function imageResponse(buf: Buffer, type: string, privateCache: boolean): Response {
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": type, "cache-control": privateCache ? "private, max-age=86400" : "public, max-age=3600", "x-content-type-options": "nosniff" },
  });
}
