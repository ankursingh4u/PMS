// dist/ is gitignored and rebuilt every time, so these per-subtree type
// markers (same trick Prisma's own generated client output uses) have to be
// (re)written as part of the build, not committed as static files.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

fs.writeFileSync(
  path.join(root, "dist/cjs/package.json"),
  JSON.stringify({ type: "commonjs" }, null, 2)
);

fs.writeFileSync(
  path.join(root, "dist/esm/package.json"),
  JSON.stringify({ type: "module" }, null, 2)
);
