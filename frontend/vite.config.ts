import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The site is a plain static React app. All data comes from Supabase (see src/lib/api.ts and .env).
export default defineConfig({
  plugins: [react(), tailwindcss()],
});
