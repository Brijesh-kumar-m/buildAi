// Public copy for this single-office deployment. No private account fields.
export function introduction(hi: boolean) {
  return {
    name: hi ? "मनोहर बाबू" : "Manohar Babu",
    area: hi ? "मिर्ज़ापुर, उत्तर प्रदेश" : "Mirzapur, Uttar Pradesh",
    work: hi
      ? "घर की मरम्मत हो या नया मकान बनवाना हो, अपने काम और बजट पर मनोहर बाबू से सीधे बात करें।"
      : "Planning a repair, an extra room or a new home? Talk directly to Manohar Babu about your plans and budget.",
    phone: "",
    photo: false,
  };
}
