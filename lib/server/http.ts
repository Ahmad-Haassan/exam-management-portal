import type { z } from "zod";
import { ApiError } from "./utils";

export async function parseBody<S extends z.ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(400, result.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; "));
  }
  return result.data;
}

export async function routeParams<T extends Record<string, string | string[]>>(
  params: Promise<T> | T,
): Promise<T> {
  return params instanceof Promise ? params : Promise.resolve(params);
}
