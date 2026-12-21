import Showcase from "../../components/Showcase";
export const metadata = {
  metadataBase: new URL("https://" + (process.env.VERCEL_PROJECT_PRODUCTION_URL || "buildai-test.vercel.app")),
  title: "मनोहर बाबू · मिर्ज़ापुर में घर निर्माण",
  description: "घर के डिज़ाइन देखें और अपने प्लॉट व बजट के बारे में मनोहर बाबू से बात करें।",
  openGraph: {
    title: "मनोहर बाबू · घर निर्माण, मिर्ज़ापुर",
    description: "घर के डिज़ाइन के नमूने और संपर्क",
    images: [{ url: "/verandah.webp", alt: "बरामदे वाले घर का AI नमूना" }],
  },
};
export default function Portfolio() {
  return <Showcase website />;
}
