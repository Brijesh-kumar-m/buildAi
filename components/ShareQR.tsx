import { houseMark } from "../domain/portfolio";
import { QRCodeCanvas } from "qrcode.react";
import { useRef } from "react";
import { QrCode, Download } from "lucide-react";
export default function ShareQR({
  url,
  name,
  hi,
}: {
  url: string;
  name: string;
  hi: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const title = hi ? "भवन निर्माण ठेकेदार" : "Home construction";
  const scan = hi ? "काम देखें और बात करें" : "See our work and request a call";
  async function save() {
    await document.fonts.ready;
    const qr = ref.current;
    if (!qr) return;
    const result = document.createElement("canvas");
    result.width = 960;
    result.height = 1320;
    const ctx = result.getContext("2d")!;
    const family = getComputedStyle(qr).fontFamily;
    const navy = "#102c50";
    ctx.fillStyle = navy;
    ctx.fillRect(0, 0, 960, 1320);
    ctx.fillStyle = "#fff9ef";
    ctx.fillRect(0, 0, 960, 302);
    ctx.save();
    ctx.translate(416, 14);
    ctx.scale(2, 2);
    ctx.fillStyle = "#fa8b29";
    ctx.beginPath();
    ctx.arc(44, 15, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = navy;
    ctx.fill(new Path2D(houseMark.roof));
    ctx.fill(new Path2D(houseMark.walls));
    ctx.fillStyle = "white";
    ctx.fill(new Path2D(houseMark.window));
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillStyle = navy;
    ctx.font = "700 62px " + family;
    ctx.fillText(name, 480, 202, 880);
    ctx.font = "500 36px " + family;
    ctx.fillText(title, 480, 262, 880);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qr, 120, 366, 720, 720);
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 46px " + family;
    ctx.fillText(scan, 480, 1182, 900);
    ctx.fillStyle = "#ffb362";
    ctx.font = "500 34px " + family;
    ctx.fillText(
      hi ? "फ़ोन का कैमरा खोलकर स्कैन करें" : "Scan with your phone camera",
      480,
      1249,
    );
    const a = document.createElement("a");
    a.href = result.toDataURL("image/png");
    a.download = "BuildAI-contact.png";
    a.click();
  }
  return (
    <details className="shareQR">
      <summary>
        <QrCode size={18} /> {hi ? "फ़ोन से स्कैन करने वाला कार्ड" : "Show a QR card"}
      </summary>
      <div>
        <strong>{name}</strong>
        <QRCodeCanvas
          value={url}
          fgColor="#102c50"
          size={720}
          level="M"
          marginSize={4}
          ref={ref}
          title={scan}
        />
        <p>
          {hi
            ? "कैमरा खोलकर स्कैन करें। इससे सिर्फ़ ठेकेदार का परिचय खुलता है। निजी हिसाब साझा नहीं होगा।"
            : "Scan to open the contractor’s card. Private account details stay private."}
        </p>
        <button className="btn" type="button" onClick={save}>
          <Download size={16} />
          {hi ? "कार्ड की फ़ोटो सेव करें" : "Save QR image"}
        </button>
      </div>
    </details>
  );
}
