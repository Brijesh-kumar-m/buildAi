// The approved utility template has one positional amount parameter.
export const paymentTemplate =
  "नमस्ते, आपके निर्माण बिल में ₹{{1}} का भुगतान बाकी है। अगर भुगतान कर दिया है तो कृपया रसीद साझा करें। रिमाइंडर बंद करने के लिए हमें बताएं।";
export function paymentPreview(amount: number) {
  return paymentTemplate.replace("{{1}}", amount.toFixed(2));
}
export function eligibility(x: {
  amount: number;
  consent: boolean;
  held: boolean;
  cycle: string;
  day: string;
  duplicate: boolean;
  recent: boolean;
  hour: number;
}) {
  if (!x.consent) return "consent";
  if (x.held) return "hold";
  if (!x.cycle || x.cycle > x.day) return "future";
  if (x.amount <= 0) return "paid";
  if (x.duplicate) return "duplicate";
  if (x.recent) return "recent";
  if (x.hour < 10 || x.hour >= 18) return "later";
  return "ready";
}
