import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { fontFamily: { serif: ["Georgia", "Cambria", "serif"] } } },
  plugins: [],
};
export default config;
