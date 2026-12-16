import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        midnight: "#102235",
        security: "#087F70",
        accent: "#20B99A",
        surface: "#E8EEF3",
      },
    },
  },
  plugins: [],
} satisfies Config;
