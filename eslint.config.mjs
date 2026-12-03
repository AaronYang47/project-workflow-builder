import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    // The audit-log console is a plain static page, not a Next.js app: its
    // location.href calls download API exports rather than open Next pages.
    files: ["auditlog/public/**"],
    rules: { "@next/next/no-location-assign-relative-destination": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "worker-configuration.d.ts",
    "**/* 2.*",
  ]),
]);
