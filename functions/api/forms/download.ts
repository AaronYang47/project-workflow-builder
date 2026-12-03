import catalog from "../../../src/data/forms-relationships.json";
import { fileForbidden, issuedFormsPrefix, requireFileUser } from "../_file-access";

const issued: Record<string, { file: string; sourceHash: string }> = catalog.forms;

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireFileUser(request, env);
  if (auth.response) return auth.response;

  const code = new URL(request.url).searchParams.get("code") ?? "";
  if (!Object.hasOwn(issued, code)) return fileForbidden();
  if (!env.R2_BUCKET) return new Response("The forms library is unavailable.", { status: 503 });

  const { file, sourceHash } = issued[code];
  const name = file.split("/").at(-1)!;
  try {
    const object = await env.R2_BUCKET.get(`${issuedFormsPrefix}${sourceHash}/${file}`);
    if (!object)
      return new Response("This issued template is not available in the forms library.", {
        status: 404,
      });
    return new Response(object.body, {
      headers: {
        "cache-control": "private, no-store",
        "content-disposition": `attachment; filename="${name}"`,
        "content-type": file.endsWith(".xlsx")
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : file.endsWith(".pdf")
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response("The forms library could not be reached.", { status: 503 });
  }
};
