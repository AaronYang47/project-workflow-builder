import catalog from "../../../src/data/forms-relationships.json";
import { requireFileUser } from "../_file-access";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireFileUser(request, env);
  if (auth.response) return auth.response;
  return Response.json(catalog, { headers: { "cache-control": "private, no-store" } });
};
