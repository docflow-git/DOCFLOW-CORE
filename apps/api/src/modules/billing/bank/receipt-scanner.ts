import { Socket } from "node:net";

export type ScanResult = "clean" | "infected" | "failed";
export const RECEIPT_TYPES = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" } as const;

/** The file must really be what its type says (the browser's content type is not trusted). */
export function sniffType(buf: Buffer): keyof typeof RECEIPT_TYPES | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  return null;
}

const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

/** Local checks that need no service: the EICAR test string, and the active content a PDF receipt never needs. */
export function builtinScan(buf: Buffer, type: string): ScanResult {
  const text = buf.toString("latin1");
  if (text.includes(EICAR)) return "infected";
  if (type === "application/pdf" && /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|RichMedia|XFA)\b/.test(text)) return "infected";
  if (/<script[\s>]/i.test(text) || /<\?php/i.test(text)) return "infected";
  return "clean";
}

/** ClamAV over its TCP port (clamd INSTREAM). Used when CLAMAV_HOST is set (recommended in production). */
export function clamScan(buf: Buffer, host: string, port: number, timeoutMs = 15000): Promise<ScanResult> {
  return new Promise((resolve) => {
    const s = new Socket(); let out = "";
    const done = (r: ScanResult) => { s.destroy(); resolve(r); };
    s.setTimeout(timeoutMs, () => done("failed"));
    s.on("error", () => done("failed"));
    s.on("data", (d) => { out += d.toString("latin1"); });
    s.on("end", () => done(out.includes("FOUND") ? "infected" : out.includes("OK") ? "clean" : "failed"));
    s.connect(port, host, () => {
      s.write("zINSTREAM\0");
      for (let i = 0; i < buf.length; i += 65536) {
        const chunk = buf.subarray(i, i + 65536); const len = Buffer.alloc(4); len.writeUInt32BE(chunk.length); s.write(len); s.write(chunk);
      }
      s.write(Buffer.alloc(4));
    });
  });
}

export async function scanReceipt(buf: Buffer, type: string): Promise<ScanResult> {
  const first = builtinScan(buf, type);
  if (first !== "clean") return first;
  if (process.env.CLAMAV_HOST) return clamScan(buf, process.env.CLAMAV_HOST, Number(process.env.CLAMAV_PORT ?? 3310));
  return "clean";
}
