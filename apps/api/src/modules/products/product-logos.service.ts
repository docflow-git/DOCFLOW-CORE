import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { StorageService, type StoredFile } from "../storage/storage.service";

export const LOGO_MAX_BYTES = 1024 * 1024;
const PREFIX = "product-logos/";
export const LOGO_FILE = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;

/** Detects the real image type from the first bytes, so the client-sent mimetype/extension is never trusted. */
function sniff(b: Buffer): { ext: "png" | "jpg" | "webp"; type: string } | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", type: "image/png" };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

@Injectable()
export class ProductLogosService {
  constructor(private readonly storage: StorageService) {}

  /** Stores the logo and returns the public URL to save as the product's iconUrl. */
  async upload(file: Express.Multer.File | undefined): Promise<{ url: string }> {
    if (!file) throw new BadRequestException("Choose an image file (field name: file)");
    const kind = sniff(file.buffer);
    if (!kind) throw new BadRequestException("Logo must be a PNG, JPG or WebP image");
    const name = `${randomUUID()}.${kind.ext}`;
    await this.storage.put(PREFIX + name, file.buffer, kind.type);
    return { url: `${this.storage.publicApiUrl}/v1/products/logos/${name}` };
  }

  /** Processed logos by file name (files are immutable: a new upload always gets a new name). */
  private readonly cache = new Map<string, StoredFile>();

  /**
   * Returns the logo cropped to its artwork (empty margins removed) and scaled to a common height (96px),
   * so every logo renders at the same visual size whatever padding the uploaded file had.
   */
  async read(name: string): Promise<StoredFile> {
    if (!LOGO_FILE.test(name)) throw new NotFoundException("Logo not found");
    const hit = this.cache.get(name);
    if (hit) return hit;
    const file = await this.storage.get(PREFIX + name);
    if (!file) throw new NotFoundException("Logo not found");
    let result: StoredFile = file;
    try {
      const body = await sharp(file.body)
        .trim({ threshold: 12 })
        .resize({ height: 96, width: 800, fit: "inside" })
        .png()
        .toBuffer();
      result = { body, contentType: "image/png" };
    } catch {
      // Not trimmable (e.g. fully blank): serve the original.
    }
    if (this.cache.size >= 200) this.cache.clear();
    this.cache.set(name, result);
    return result;
  }
}
