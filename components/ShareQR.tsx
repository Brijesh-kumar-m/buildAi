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
  const title = hi ? "मकान बनाने के ठेकेदार" : "Home construction";
  const scan = hi ? "काम देखें और बात करें" : "See our work and request a call";
  async function save() {
    await document.fonts.ready;
    const qr = ref.current;
    if (!qr) return;
    const result = document.createElement("canvas");
    result.width = 960;
    result.height = 1170;
    const ctx = result.getContext("2d")!;
    const family = getComputedStyle(qr).fontFamily;
    ctx.fillStyle = "#174940";
    ctx.fillRect(0, 0, 960, 1170);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd5a3";
    ctx.font = "500 38px " + family;
    ctx.fillText(title, 480, 93, 880);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 62px " + family;
    ctx.fillText(name, 480, 186, 880);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qr, 120, 242, 720, 720);
    ctx.font = "600 46px " + family;
    ctx.fillText(scan, 480, 1050, 900);
    ctx.fillStyle = "#ffe3bd";
    ctx.font = "500 32px " + family;
    ctx.fillText(
      hi ? "फ़ोन का कैमरा खोलकर स्कैन करें" : "Scan with your phone camera",
      480,
      1115,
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
          size={720}
          level="M"
          marginSize={4}
          ref={ref}
          title={scan}
        />
        <p>
          {hi
            ? "कैमरा खोलकर स्कैन करें। इससे सिर्फ़ ठेकेदार का परिचय खुलता है। निजी डेमो में साइट की अनुमति भी चाहिए।"
            : "Scan to open the contractor’s card. This private preview also requires host access."}
        </p>
        <button className="btn" type="button" onClick={save}>
          <Download size={16} />
          {hi ? "कार्ड की फ़ोटो सेव करें" : "Save QR image"}
        </button>
      </div>
    </details>
  );
}
