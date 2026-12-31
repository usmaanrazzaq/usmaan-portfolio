import handler from "vinext/server/fetch-handler";

// The response cache's Durable Object and entrypoints come from vinext.
export * from "vinext/server/fetch-handler";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };
type SiteHandler = { fetch(request: Request, env: Env, ctx: unknown): Promise<Response> };

/**
 * Serves /video/ with byte ranges. Workers static assets answer a Range
 * request with the whole file and a 200, and Safari will not play a video
 * without a 206. Everything else about the response is left as it was.
 */
async function serveVideo(request: Request, env: Env): Promise<Response> {
  const asset = await env.ASSETS.fetch(request);
  const headers = new Headers(asset.headers);
  if (asset.ok) headers.set("Accept-Ranges", "bytes");

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
  const ifRange = request.headers.get("If-Range");
  const isRange =
    request.method === "GET" &&
    asset.status === 200 &&
    range !== null &&
    (range[1] !== "" || range[2] !== "") &&
    (ifRange === null || ifRange === asset.headers.get("ETag"));
  if (!isRange) return new Response(asset.body, { status: asset.status, headers });

  // Held in memory to learn its size, which the asset response may not state.
  // Files in public/ are capped at 25 MiB.
  const file = await asset.arrayBuffer();
  const size = file.byteLength;
  const [, from, to] = range;
  const start = from ? Number(from) : Math.max(size - Number(to), 0);
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;

  if (start >= size || end < start) {
    headers.delete("Content-Length");
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(file.slice(start, end + 1), { status: 206, headers });
}

const worker: SiteHandler = {
  fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith("/video/")) return serveVideo(request, env);
    return (handler as unknown as SiteHandler).fetch(request, env, ctx);
  },
};

export default worker;
