import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Carga las variables de la base local (generadas con `supabase status`).
process.loadEnvFile(".env.local");

export default defineConfig({
  plugins: [react()],
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
