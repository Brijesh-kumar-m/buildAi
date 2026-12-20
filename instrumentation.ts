export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.VERCEL !== "1" &&
    !process.env.BUILDAI_SUPABASE_URL &&
    !process.env.BUILDAI_SUPABASE_KEY &&
    process.env.BUILDAI_STORAGE !== "supabase" &&
    process.env.WA_ENABLED === "1" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { runReminders } = await import("./server/reminders");
    const check = () => {
      void runReminders().catch(() => console.error("Reminder check failed"));
    };
    setInterval(check, 300000).unref();
    setTimeout(check, 15000).unref();
  }
}
