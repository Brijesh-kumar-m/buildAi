import Showcase from "../../components/Showcase";
export const metadata = {
  metadataBase: new URL(
    "https://" +
      (process.env.VERCEL_PROJECT_PRODUCTION_URL || "buildai-test.vercel.app"),
  ),
  title: "मनोहर बाबू · मिर्ज़ापुर में घर निर्माण और मरम्मत",
  description:
    "एक कमरा जोड़ना हो या पूरा घर बनवाना हो, डिज़ाइन देखें और अपने बजट पर मनोहर बाबू से बात करें।",
  openGraph: {
    title: "मनोहर बाबू · घर निर्माण, मिर्ज़ापुर",
    description:
      "एक कमरे से लेकर पूरे घर तक। डिज़ाइन देखें और अपने काम पर बात करने का समय चुनें।",
    images: [{ url: "/verandah.webp", alt: "बरामदे वाले घर का AI नमूना" }],
  },
};
export default function Portfolio() {
  return (
    <>
      <link
        rel="preload"
        as="image"
        type="image/webp"
        media="(max-width: 760px)"
        href="/verandah-mobile.webp"
        fetchPriority="high"
      />
      {/* Start the public read while the JS downloads. No session, visitor
          details or permanent cache. The client consumes it once. */}
      <script dangerouslySetInnerHTML={{__html: `
        window.portfolioVisit = fetch("/api/customer/visit", {
          method:"POST", cache:"no-store", credentials:"omit",
          headers:{"content-type":"application/json","x-buildai":"1"},
          body:JSON.stringify({link:"portfolio"})
        }).then(r => r.ok ? r.json() : null).catch(() => null)
      `}} />
      <Showcase website />
    </>
  );
}
