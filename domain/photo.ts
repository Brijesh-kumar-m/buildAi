export async function toFile(file: File) {
  let blob: Blob = file;
  if (file.type.startsWith("image/")) {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const c = document.createElement("canvas");
    c.width = image.width * scale;
    c.height = image.height * scale;
    c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
    image.close();
    blob = await new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject()), "image/jpeg", 0.86),
    );
  }
  if (blob.size > 6 * 1024 * 1024) throw Error("FILE");
  const data = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
  return {
    name:
      blob === file ? file.name : file.name.replace(/\.[^.]+$/, "") + ".jpg",
    data,
  };
}
