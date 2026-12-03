import type { Config } from "tailwindcss";
import { auracarePreset } from "@auracare/config/tailwind-preset";

const config: Config = {
  presets: [auracarePreset as Partial<Config>],
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
  ],
};

export default config;
