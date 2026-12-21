// Public copy for this single-office deployment. No private account fields.
export function introduction(hi: boolean) {
  return {
    name: hi ? "मनोहर बाबू" : "Manohar Babu",
    area: hi ? "मिर्ज़ापुर, उत्तर प्रदेश" : "Mirzapur, Uttar Pradesh",
    work: hi
      ? "अपने प्लॉट, परिवार और बजट के हिसाब से घर बनवाने की बात करें। नक्शे से लेकर साइट पर काम की प्रगति तक, हर पड़ाव पर साथ रहें।"
      : "Plan your home around your plot, family and budget. Follow the work from the first drawing to the last site update.",
    phone: "",
    photo: false,
  };
}
