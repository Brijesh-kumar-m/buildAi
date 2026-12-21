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

// Shared SVG and canvas paths on a 64 × 60 grid.
export const houseMark = {
  roof: "M1 32 25 9l14 13 5-4 19 18h-9L44 26l-5 5-14-13L10 32z",
  walls: "M9 35 25 21l16 15v17H9zM45 34l9 8v11h-9z",
  window: "M19 36h5v5h-5zm7 0h5v5h-5zm-7 7h5v5h-5zm7 0h5v5h-5z",
};
