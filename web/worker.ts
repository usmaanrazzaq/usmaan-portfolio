import handler from "vinext/server/fetch-handler";

// The response cache's Durable Object and entrypoints come from vinext.
export * from "vinext/server/fetch-handler";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };
type SiteHandler = { fetch(request: Request, env: Env, ctx: unknown): Promise<Response> };

declare const __VIDEO_SIZES__: Record<string, number | undefined>;
// Keep the Workers-only type local so it doesn't replace the site's DOM types.
declare const FixedLengthStream: new (length: number) => ReadableWritablePair<Uint8Array, Uint8Array>;

function streamRange(body: ReadableStream<Uint8Array>, start: number, end: number, size: number) {
  // Forward whole-file ranges directly. For seeks, discard preceding chunks
  // and cancel the asset stream as soon as the requested bytes are delivered.
  if (start === 0 && end === size - 1) return body;

  let offset = 0;
  const range = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      const first = offset;
      offset += chunk.byteLength;
      if (offset <= start) return;
      controller.enqueue(chunk.subarray(Math.max(0, start - first), end + 1 - first));
      if (offset > end) controller.terminate();
    },
  });
  // Workers derives Content-Length from the stream, ignoring manual headers.
  return body.pipeThrough(range).pipeThrough(new FixedLengthStream(end - start + 1));
}

/**
 * Serves /video/ with byte ranges. Workers static assets answer a Range
 * request with the whole file and a 200, and Safari will not play a video
 * without a 206. Everything else about the response is left as it was.
 */
async function serveVideo(request: Request, env: Env, size: number): Promise<Response> {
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
  if (!isRange || !asset.body) {
    return new Response(asset.body, { status: asset.status, headers });
  }

  const [, from, to] = range;
  const start = from ? Number(from) : Math.max(size - Number(to), 0);
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;

  if (start >= size || end < start) {
    await asset.body.cancel();
    headers.delete("Content-Length");
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  return new Response(streamRange(asset.body, start, end, size), { status: 206, headers });
}

const worker: SiteHandler = {
  fetch(request, env, ctx) {
    // Let vinext handle the legacy .mov redirects in next.config.ts.
    const size = __VIDEO_SIZES__[new URL(request.url).pathname];
    if (size !== undefined) return serveVideo(request, env, size);
    return (handler as unknown as SiteHandler).fetch(request, env, ctx);
  },
};

export default worker;
