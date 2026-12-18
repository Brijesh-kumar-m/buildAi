import { mkdtemp, copyFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWorker, OEM, PSM } from "tesseract.js";
// Put both local dictionaries together. The receipt itself stays in memory.
export async function portableOcr(image: Buffer, hindi = false) {
  const dir = (code: string) =>
    join(
      process.cwd(),
      "node_modules",
      "@tesseract.js-data",
      code,
      "4.0.0_best_int",
    );
  const work = hindi
    ? await mkdtemp(join(tmpdir(), "buildai-ocr-"))
    : undefined;
  try {
    if (work)
      for (const code of ["hin", "eng"]) {
        const file = code + ".traineddata.gz";
        await copyFile(join(dir(code), file), join(work, file));
      }
    return await readReceipt(
      image,
      work ?? dir("eng"),
      hindi ? "hin+eng" : "eng",
    );
  } finally {
    if (work) await rm(work, { recursive: true, force: true });
  }
}
async function readReceipt(image: Buffer, langPath: string, lang: string) {
  const worker = await createWorker(lang, OEM.LSTM_ONLY, {
    langPath,
    gzip: true,
    cacheMethod: "none",
    errorHandler: () => {},
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const output = await Promise.race([
      worker.recognize(image, {}, { tsv: true, text: true }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("SCAN")), 30000);
      }),
    ]);
    return output.data.tsv ?? "";
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}
