import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const mode = process.argv[2];
if (mode !== "--local" && mode !== "--remote") {
  throw new Error("Usage: node scripts/publish-issued-forms.mjs --local|--remote");
}
const { forms } = JSON.parse(
  await readFile(join(root, "src/data/forms-relationships.json"), "utf8"),
);
const templates = Object.values(forms);

// Validate the whole release before sending any bytes to storage.
for (const { file, sourceHash } of templates) {
  const bytes = await readFile(join(root, "Forms", file));
  if (createHash("sha256").update(bytes).digest("hex") !== sourceHash) {
    throw new Error(`Issued template does not match its relationship evidence: ${file}`);
  }
}

for (const { file, sourceHash } of templates) {
  const result = spawnSync(
    process.execPath,
    [
      join(root, "node_modules/wrangler/bin/wrangler.js"),
      "r2",
      "object",
      "put",
      `project-workflow-builder-files/issued-forms/${sourceHash}/${file}`,
      "--file",
      join(root, "Forms", file),
      mode,
    ],
    { cwd: root, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Template upload failed: ${file}`);
}
