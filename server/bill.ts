import { managed } from "./platform";
import { portableOcr } from "./ocr";
import { execFile } from "node:child_process";
import { z } from "zod";
import sharp from "sharp";
import { requireUser } from "./db";

// A deliberately small parser. Only labelled totals are candidates, never tax IDs or telephone numbers.
export function readLines(lines: string[]) {
  let amount: number | undefined,
    rank = 0,
    date = "",
    reference = "";
  for (const raw of lines) {
    const s = raw
      .normalize("NFC")
      .replace(/[०-९]/g, (n) => String(n.charCodeAt(0) - 0x0966))
      .replace(
        /^\s*(?:कुल\s*(?:राशि|रकम|योग|जोड़|जोड़)|देय\s*(?:राशि|रकम)|शुद्ध\s*राशि|महायोग|अंतिम\s*राशि)/u,
        "Grand Total",
      )
      .replace(/^\s*(?:कुल|योग|टोटल)(?=[ :०-९0-9])/u, "Total")
      .replace(/^\s*(?:बिल\s*)?(?:दिनांक|तिथि|तारीख़?)/u, "Date")
      .replace(
        /^\s*(?:बिल|रसीद|चालान)\s*(?:संख्या|क्रमांक|नंबर|नम्बर|नं\.?|सं\.?)/u,
        "Invoice No",
      )
      .replace(/(?:रुपये|रु\.?|₹)\s*$/u, "")
      .replace(/रु\.?\s*(?=\d)/u, "Rs ");

    const m = s.match(
      /^\s*(grand total|net payable|amount payable|net total|total amount|total|invoice total)\s*[:=.\-]?\s*(?:rs\.?|inr|₹)?\s*([0-9][\d,]*(?:\.\d{1,2})?)\s*(?:\/-)?\s*$/i,
    );
    if (
      m &&
      /^(?:\d+|\d{1,3}(?:,\d\d)*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(
        m[2],
      )
    ) {
      const n = Number(m[2].replaceAll(",", "")),
        r = m[1].toLowerCase() === "total" ? 1 : 2;
      if (n > 0 && n <= 1e11 && r >= rank) {
        amount = r === rank && amount !== n ? undefined : n;
        rank = r;
      }
    }
    const d = s.match(
      /^\s*(?:(?:bill|invoice)\s+)?date\s*[:.\-]?\s*(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})\b/i,
    );
    if (d) {
      const iso =
        d[3] + "-" + d[2].padStart(2, "0") + "-" + d[1].padStart(2, "0");
      if (z.iso.date().safeParse(iso).success) date = iso;
    }
    const id = s.match(
      /^\s*(?:bill|receipt|invoice)\s*(?:no\.?|number|#)\s*[:.-]?\s*([\da-z][\da-z/-]{0,39})\s*$/i,
    );
    if (id) reference = id[1];
  }
  return { amount, reference, date };
}
// Check the number at the same position using English digits alone.
// A missed leading digit can leave a perfectly valid looking total.
export function verifyTotal(amount: number, boxes: number[][], second: string) {
  const words = second
    .split("\n")
    .map((s) => s.split("\t"))
    .filter((a) => a[0] === "5" && a[11]?.trim());
  return (
    boxes.length > 0 &&
    boxes.every(([x, y]) => {
      const hits = words.filter(
        (a) =>
          x >= +a[6] && x <= +a[6] + +a[8] && y >= +a[7] && y <= +a[7] + +a[9],
      );
      return (
        hits.length === 1 &&
        readLines(["Total " + hits[0][11]]).amount === amount
      );
    })
  );
}
let active = false;
export async function scanBill(token: string, input: unknown) {
  requireUser(token);
  const { data, hindi } = z
    .object({
      hindi: z.boolean().default(false),
      data: z.string().max(8400000).min(100).base64(),
    })
    .parse(input);
  if (active) throw Error("WAIT");
  active = true;
  try {
    const image = await sharp(Buffer.from(data, "base64"), {
      limitInputPixels: 4200000,
    })
      .rotate()
      .resize({
        width: 1900,
        height: 2100,
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: "#fff" })
      .grayscale()
      .png()
      .toBuffer();
    const tsv =
      hindi || managed || process.env.BUILDAI_OCR === "portable"
        ? await portableOcr(image, hindi)
        : await new Promise<string>((resolve, reject) => {
            const child = execFile(
              "tesseract",
              ["stdin", "stdout", "-l", "eng", "--psm", "6", "tsv"],
              {
                timeout: 15000,
                maxBuffer: 1048576,
                env: {
                  NODE_ENV: process.env.NODE_ENV,
                  PATH: process.env.PATH,
                  OMP_THREAD_LIMIT: "1",
                },
              },
              (e, stdout) => (e ? reject(e) : resolve(stdout)),
            );
            child.stdin?.on("error", () => {});
            child.stdin?.end(image);
          });
    let sum = 0,
      count = 0;
    const lines = new Map<string, string>();
    const last = new Map<string, number[]>();
    for (const line of tsv.split("\n")) {
      const a = line.split("\t");
      if (a[0] !== "5" || !a[11]?.trim() || !(Number(a[10]) >= 0)) continue;
      const k = a.slice(1, 5).join("/");
      lines.set(k, ((lines.get(k) || "") + " " + a[11]).trim());
      last.set(k, [+a[6] + +a[8] / 2, +a[7] + +a[9] / 2]);
      sum += Number(a[10]);
      count++;
    }
    const fields = readLines([...lines.values()]);
    let reviewAmount = false;
    if (hindi && fields.amount) {
      const boxes = [...lines]
        .filter(([, s]) => readLines([s]).amount === fields.amount)
        .map(([k]) => last.get(k)!);
      if (!verifyTotal(fields.amount, boxes, await portableOcr(image))) {
        fields.amount = undefined;
        reviewAmount = true;
      }
    }
    return {
      ...fields,
      reviewAmount,
      confidence: count ? Math.round(sum / count) : 0,
    };
  } catch {
    throw Error("SCAN");
  } finally {
    active = false;
  }
}
