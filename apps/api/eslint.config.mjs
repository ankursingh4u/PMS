import tsParser from "@typescript-eslint/parser";

/**
 * Structurally closes the raw-prisma-import bypass: feature modules must go
 * through TenantPrismaService. The tenant module (which legitimately resolves
 * Hotel, with no tenant context yet) and the health module (which has no
 * tenant at all) are exempt. RLS + the two-role split are the real backstop —
 * this rule just stops accidental "empty results" bugs before they happen.
 * print-bridge.guard.ts is exempt for the same reason as the tenant module:
 * it resolves Hotel by subdomain before any tenant context exists.
 */
export default [
  {
    files: ["src/**/*.ts"],
    ignores: ["src/tenant/**", "src/health/**", "src/printers/print-bridge.guard.ts"],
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
