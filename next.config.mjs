export default {
  devIndicators: false,
  serverExternalPackages: [
    "pdfkit",
    "tesseract.js",
    "@tesseract.js-data/eng",
    "@tesseract.js-data/hin",
  ],
  outputFileTracingIncludes: {
    "/api/*": [
      "./fonts/*",
      "./node_modules/@tesseract.js-data/eng/4.0.0_best_int/*",
      "./node_modules/@tesseract.js-data/hin/4.0.0_best_int/*",
      "./node_modules/tesseract.js-core/*",
    ],
  },
  experimental: { cpus: 1 },
  poweredByHeader: false,
};
