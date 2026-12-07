import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { compareLocalPrices, isPricingSupplier, pricingSuppliers, type PricingSupplier } from "./pricing-lab-model.ts";
import { renderPricingLab } from "./pricing-lab-view.ts";

const host = "127.0.0.1";
const port = Number(process.argv[2] ?? 3115);
const authority = `${host}:${port}`;
const origin = `http://${authority}`;
const maximumFormBytes = 4096;

async function readForm(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > maximumFormBytes) return undefined;
    chunks.push(buffer);
  }
  const input = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
  if (!isPricingSupplier(input.get("supplier")) || input.get("region") !== "northShore") return undefined;
  return input;
}

function send(response: ServerResponse, status: number, content: string, html = false) {
  response.writeHead(status, {
    "Content-Type": `${html ? "text/html" : "text/plain"}; charset=utf-8`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  });
  response.end(content);
}

if (process.env.NODE_ENV === "production" || !Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error("The pricing lab requires a development process and a local port from 1024 to 65535.");
  process.exitCode = 1;
} else {
  const sources = new Map<PricingSupplier, ReturnType<typeof pricingSuppliers.contact.load> extends Promise<infer T> ? Promise<T | undefined> : never>();
  const load = (id: PricingSupplier) => {
    const cached = sources.get(id);
    if (cached) return cached;
    const source = pricingSuppliers[id].load().catch(() => undefined);
    sources.set(id, source);
    return source;
  };
  createServer(async (request, response) => {
    const fetchSite = request.headers["sec-fetch-site"];
    if (request.socket.remoteAddress !== host || request.headers.host !== authority ||
      (fetchSite && !["none", "same-origin"].includes(fetchSite))) return send(response, 403, "Loopback requests only.");
    if (request.url === "/favicon.ico") return send(response, 204, "");
    if (request.url !== "/pricing-lab/" && request.url !== "/zh/pricing-lab/") return send(response, 404, "Not found.");
    if (request.method !== "GET" && request.method !== "POST") return send(response, 405, "Method not allowed.");
    if (request.method === "POST" && (request.headers.origin !== origin ||
      request.headers["content-type"]?.split(";")[0] !== "application/x-www-form-urlencoded")) return send(response, 403, "Same-origin form required.");
    try {
      const input = request.method === "POST" ? await readForm(request) : new URLSearchParams();
      if (!input) return send(response, 400, "Invalid comparison form.");
      const selected = input.get("supplier");
      const supplier = isPricingSupplier(selected) ? selected : "contact";
      const snapshot = await load(supplier);
      const locale = request.url.startsWith("/zh/") ? "zh" : "en";
      const contact = supplier === "mercury" && input.get("compare-contact") === "yes" ? await load("contact") : undefined;
      return send(response, snapshot ? 200 : 503, renderPricingLab(locale, snapshot && compareLocalPrices(snapshot, input, supplier, contact)), true);
    } catch {
      return send(response, 500, "Unable to calculate this comparison.");
    }
  }).listen(port, host, () => console.log(`Local pricing lab at ${origin}/pricing-lab/`));
}
