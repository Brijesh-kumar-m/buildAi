import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-devanagari";
import "./style.css";
import "./studio.css";
import "./viewer.css";
import "./delivery.css";
import "./customer.css";
import "./diary.css";
import "./accounts.css";
import "./team.css";
export const metadata = {
  title: "BuildAI · Contractor Workspace",
  description: "घर बनाने के हर काम का हिसाब एक जगह।",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body>{children}</body>
    </html>
  );
}
