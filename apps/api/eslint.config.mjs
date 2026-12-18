import tsParser from "@typescript-eslint/parser";

/**
 * Structurally closes the raw-prisma-import bypass: feature modules must go
 * through TenantPrismaService. The tenant module (which legitimately resolves
 * Hotel, with no tenant context yet) and the health module (which has no
 * tenant at all) are exempt. RLS + the two-role split are the real backstop —
 * this rule just stops accidental "empty results" bugs before they happen.
 */
export default [
  {
    files: ["src/**/*.ts"],
    ignores: ["src/tenant/**", "src/health/**"],
    languageOptions: { parser: tsParser },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@hotel-suite/db",
              importNames: ["prisma"],
              message: "Use TenantPrismaService instead of the raw prisma client here.",
            },
          ],
        },
      ],
    },
  },
];
