import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";

export async function readLocalPricingSource(path: string) {
  const incoming = await realpath(".local-data/incoming");
  const source = await realpath(resolve(path));
  const inside = relative(incoming, source);
  if (!inside || inside.startsWith("..") || isAbsolute(inside) || !/\.(json|txt)$/i.test(inside)) throw new Error("Use a snapshot in .local-data/incoming");
  return readFile(source);
}
