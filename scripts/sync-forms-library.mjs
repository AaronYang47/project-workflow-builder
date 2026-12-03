import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = process.argv[2] && resolve(process.argv[2]);
if (!source) {
  throw new Error('Usage: node scripts/sync-forms-library.mjs "/path/to/latest forms"');
}
const graph = JSON.parse(await readFile(join(root, "src/data/forms-relationships.json"), "utf8"));
const destination = join(root, "Forms");
if (source === destination) throw new Error("Choose the issued source folder.");
const staging = join(root, `.forms-library-${randomUUID()}`);
const backup = `${staging}-previous`;
const expected = Object.values(graph.forms);
let moved = false;
try {
  await mkdir(staging);
  for (const form of expected) {
    const sourceFile = join(source, form.file);
    const targetFile = join(staging, form.file);
    const bytes = await readFile(sourceFile);
    if (createHash("sha256").update(bytes).digest("hex") !== form.sourceHash) {
      throw new Error(`Release evidence needs refreshing before synchronization: ${form.file}`);
    }
    await mkdir(dirname(targetFile), { recursive: true });
    await copyFile(sourceFile, targetFile);
  }
  const pricing = await readdir(join(source, "Internal Pricing"), { withFileTypes: true });
  const workbooks = pricing.filter(
    (item) => item.isFile() && !item.name.startsWith("~$") && /\.xlsx$/i.test(item.name),
  );
  if (!workbooks.length) throw new Error("No internal pricing workbook found.");
  await mkdir(join(staging, "Internal Pricing"));
  for (const { name } of workbooks) {
    await copyFile(
      join(source, "Internal Pricing", name),
      join(staging, "Internal Pricing", basename(name)),
    );
  }
  if (
    await stat(destination).then(
      () => true,
      (error) => (error.code === "ENOENT" ? false : Promise.reject(error)),
    )
  ) {
    await rename(destination, backup);
    moved = true;
  }
  await rename(staging, destination);
  if (moved) await rm(backup, { recursive: true, force: true });
  console.log(
    `Synchronized ${expected.length} issued forms and ${workbooks.length} internal workbooks to ${destination}`,
  );
} catch (error) {
  if (
    moved &&
    !(await stat(destination).then(
      () => true,
      () => false,
    ))
  ) {
    await rename(backup, destination);
  }
  await rm(staging, { recursive: true, force: true });
  throw error;
}
