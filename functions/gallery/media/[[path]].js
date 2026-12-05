// Cloudflare Pages Function. Pages sends static files whole, but Safari only plays a video it can ask for in parts.
export async function onRequestGet({ request, next }) {
  const res = await next();
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  const headers = new Headers(res.headers);
  headers.set("accept-ranges", "bytes");
  if (!range || res.status !== 200 || !res.body) return new Response(res.body, { status: res.status, headers });
  const data = await res.arrayBuffer();
  const size = data.byteLength;
  // "bytes=-500" means the last 500 bytes
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if ((!range[1] && !range[2]) || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  headers.set("content-range", `bytes ${start}-${end}/${size}`);
  headers.set("content-length", String(end - start + 1));
  return new Response(data.slice(start, end + 1), { status: 206, headers });
}
