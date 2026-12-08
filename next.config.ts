import type { NextConfig } from "next";

// Cache Components is off on purpose: every guide page reads fresh data
// (library files or saved live guides), and the classic rendering model is
// simpler to reason about for a small app like this.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
