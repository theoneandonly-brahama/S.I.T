/**
 * Per-slot upload limits for E1-US2.
 *
 * The general upload pipeline keeps its own configurable 5 MB cap. Profile
 * slots are narrower: a profile photo is a JPEG/PNG up to 2 MB, and a CV is
 * a PDF up to 5 MB. These constants are shared by the upload pipeline and
 * the profile attachment validation so the two cannot drift.
 */
export const PROFILE_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export const PROFILE_CV_MIME_TYPES = ['application/pdf'] as const;
export const PROFILE_CREDENTIAL_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;
export const PROFILE_PHOTO_MAX_SIZE = 2 * 1024 * 1024;
export const PROFILE_CV_MAX_SIZE = 5 * 1024 * 1024;
export const PROFILE_CREDENTIAL_MAX_SIZE = 5 * 1024 * 1024;

// Verification documents use the same content policy as profile credentials:
// the slot decides identity versus diploma, not the accepted file formats.
export const VERIFICATION_IDENTITY_MIME_TYPES = PROFILE_CREDENTIAL_MIME_TYPES;
export const VERIFICATION_DIPLOMA_MIME_TYPES = PROFILE_CREDENTIAL_MIME_TYPES;
export const VERIFICATION_IDENTITY_MAX_SIZE = PROFILE_CREDENTIAL_MAX_SIZE;
export const VERIFICATION_DIPLOMA_MAX_SIZE = PROFILE_CREDENTIAL_MAX_SIZE;

// Organization logos are public showcase assets. Keep the same raster image
// policy as profile photos until a later step needs a dedicated logo format.
export const ORGANIZATION_LOGO_MIME_TYPES = PROFILE_PHOTO_MIME_TYPES;
export const ORGANIZATION_LOGO_MAX_SIZE = PROFILE_PHOTO_MAX_SIZE;

/**
 * Checks that the first bytes of a file buffer match the magic-byte
 * signature of its declared MIME type (E1-US2.b content validation).
 *
 * The declared multipart Content-Type is client-supplied and cannot be
 * trusted alone: without this check, any bytes can be stored by
 * declaring an allowed type. Magic bytes are the file-format
 * fingerprints every real encoder writes; they are not secret — this
 * is format verification, not malware detection (deferred per the
 * report's controls/limits section).
 *
 * Only the allowlisted types are supported; anything else returns
 * false (the MIME allowlist check runs first and rejects those).
 */
export function matchesMimeMagic(buffer: Buffer, mimeType: string): boolean {
  const startsWith = (bytes: number[]): boolean =>
    buffer.length >= bytes.length &&
    bytes.every((byte, index) => buffer[index] === byte);

  switch (mimeType) {
    case 'image/jpeg':
      // SOI marker + first marker byte: FF D8 FF
      return startsWith([0xff, 0xd8, 0xff]);
    case 'image/png':
      // PNG signature: 89 50 4E 47 0D 0A 1A 0A
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'image/gif':
      // 'GIF8' (GIF87a / GIF89a)
      return startsWith([0x47, 0x49, 0x46, 0x38]);
    case 'image/webp':
      // RIFF chunk (52 49 46 46) with 'WEBP' (57 45 42 50) at offset 8.
      // No explicit length check: on a short buffer buffer[8..11] is
      // undefined, which never equals the expected bytes, so the check
      // already fails safely.
      return (
        startsWith([0x52, 0x49, 0x46, 0x46]) &&
        buffer[8] === 0x57 &&
        buffer[9] === 0x45 &&
        buffer[10] === 0x42 &&
        buffer[11] === 0x50
      );
    case 'application/pdf':
      // '%PDF'
      return startsWith([0x25, 0x50, 0x44, 0x46]);
    default:
      return false;
  }
}

export function readImageDimensions(
  buffer: Buffer,
  mimeType: string
): { width: number; height: number } | null {
  if (mimeType === 'image/png') {
    // PNG IHDR: signature (8) + length (4) + type (4) + width (4) + height (4)
    if (buffer.length < 24) return null;
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (mimeType === 'image/jpeg') {
    // JPEG SOF markers: C0,C1,C2 (baseline/progressive etc.) contain dimensions.
    let i = 2; // skip SOI
    while (i + 9 < buffer.length) {
      if (buffer[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buffer[i + 1];
      const len = buffer.readUInt16BE(i + 2);
      if (len < 2) return null;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof) {
        if (i + 8 >= buffer.length) return null;
        const height = buffer.readUInt16BE(i + 5);
        const width = buffer.readUInt16BE(i + 7);
        return { width, height };
      }
      i += 2 + len;
    }
    return null;
  }
  return null;
}

export function isSquareImage(buffer: Buffer, mimeType: string): boolean {
  const dims = readImageDimensions(buffer, mimeType);
  return !!dims && dims.width > 0 && dims.width === dims.height;
}
