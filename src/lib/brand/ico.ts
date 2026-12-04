/**
 * Packs PNG images into a Windows icon (.ico) file. Every browser since IE 9
 * accepts PNG-compressed icon entries, so no bitmap conversion is needed.
 */
const HEADER_BYTES = 6;
const ENTRY_BYTES = 16;
const ICO_TYPE = 1;
const MAX_SIZE = 256;

export interface IcoImage {
  /** Square size in pixels (1–256). */
  size: number;
  png: Uint8Array;
}

export function packIco(images: IcoImage[]): Buffer {
  if (images.length === 0) throw new Error("An icon needs at least one image.");
  const header = Buffer.alloc(HEADER_BYTES + ENTRY_BYTES * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(ICO_TYPE, 2);
  header.writeUInt16LE(images.length, 4);

  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    if (!Number.isInteger(size) || size < 1 || size > MAX_SIZE) throw new Error(`Icon size ${size} is outside 1–${MAX_SIZE}.`);
    const entry = HEADER_BYTES + ENTRY_BYTES * index;
    // A width or height of 256 is stored as 0.
    header.writeUInt8(size % MAX_SIZE, entry);
    header.writeUInt8(size % MAX_SIZE, entry + 1);
    header.writeUInt8(0, entry + 2); // no palette
    header.writeUInt8(0, entry + 3); // reserved
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(png.byteLength, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.byteLength;
  });

  return Buffer.concat([header, ...images.map(({ png }) => Buffer.from(png))]);
}

/** Reads the sizes and PNG payloads back out of an .ico file (used by tests). */
export function readIco(file: Uint8Array): IcoImage[] {
  const buffer = Buffer.from(file);
  if (buffer.readUInt16LE(0) !== 0 || buffer.readUInt16LE(2) !== ICO_TYPE) throw new Error("Not an icon file.");
  const count = buffer.readUInt16LE(4);
  return Array.from({ length: count }, (_, index) => {
    const entry = HEADER_BYTES + ENTRY_BYTES * index;
    const size = buffer.readUInt8(entry) || MAX_SIZE;
    const length = buffer.readUInt32LE(entry + 8);
    const start = buffer.readUInt32LE(entry + 12);
    return { size, png: buffer.subarray(start, start + length) };
  });
}
