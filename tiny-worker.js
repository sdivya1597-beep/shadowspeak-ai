// TelegramMessenger/TinyASR, English streaming API. Only verified model assets are fetched.
const mirror = "https://dkaraush.github.io/tinyasr/";
const hf = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/";
let x,
  model,
  session,
  committed = "",
  prev = "",
  bytes = 0;
async function asset(path, digest) {
  const url =
    (path.endsWith(".gz")
      ? hf
      : "https://raw.githubusercontent.com/dkaraush/tinyasr/main/") + path;
  const key = new URL("packs/" + digest, location.href);
  const cache = await caches.open("shadowspeak-asr-1").catch(() => null);
  const saved = await cache?.match(key);
  for (const source of [saved, url, mirror + path]) {
    if (!source) continue;
    try {
      const res =
        typeof source === "string"
          ? await fetch(source, {
              credentials: "omit",
              signal: AbortSignal.timeout(100000),
            })
          : source;
      if (!res.ok) continue;
      const data = await res.arrayBuffer();
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      if (hash !== digest) continue;
      if (source !== saved)
        await cache?.put(key, new Response(data)).catch(() => {});
      bytes += data.byteLength;
      postMessage({ bytes });
      if (!path.endsWith(".gz")) return data;
      return await new Response(
        new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer();
    } catch (e) {
      console.warn("TinyASR asset", path, e.name);
    }
  }
  throw Error(path);
}
function withData(data, fn) {
  const n = data.byteLength,
    p = x.tinyasr_alloc(n);
  try {
    new Uint8Array(x.memory.buffer, p, n).set(new Uint8Array(data));
    return fn(p, n);
  } finally {
    x.tinyasr_dealloc(p, n);
  }
}
function read(p) {
  if (!p) return "";
  const a = new Uint8Array(x.memory.buffer);
  return new TextDecoder().decode(a.subarray(p, a.indexOf(0, p)));
}
async function load() {
  const [bin, voice, english] = await Promise.all([
    asset(
      "web/tinyasr.wasm",
      "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7",
    ),
    asset(
      "models/silero_vad.onnx.gz",
      "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
    ),
    asset(
      "models/en-ru-uk.tzf.gz",
      "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
    ),
  ]);
  x = (
    await WebAssembly.instantiate(bin, {
      env: { now: () => performance.now() / 1000 },
    })
  ).instance.exports;
  model = withData(english, (p, n) =>
    withData(voice, (v, l) =>
      withData(new ArrayBuffer(512), (err, size) =>
        x.tinyasr_load(p, n, v, l, err, size),
      ),
    ),
  );
  if (!model) throw Error("load");
  postMessage({ ready: true });
}
function append(s, words) {
  for (const w of words || []) s += (!s || w.join ? "" : " ") + w.text;
  return s;
}
function events(p) {
  for (const e of JSON.parse(read(p) || "[]")) {
    let text;
    if (e.type === "partial") text = append(append(committed, e.open), e.tail);
    else if (e.type === "commit" || e.type === "replace")
      text = committed = append(e.type === "replace" ? "" : committed, e.words);
    else continue;
    if (text !== prev) {
      prev = text;
      postMessage({ text });
    }
  }
}
onmessage = ({ data }) => {
  try {
    if (data === "init") {
      load().catch((e) => postMessage({ error: e.message }));
      return;
    }
    if (data === "start") {
      if (session) x.tinyasr_session_free(session);
      prev = committed = "";
      session = withData(new Uint8Array([101, 110, 0]).buffer, (l) =>
        withData(new ArrayBuffer(512), (err, n) =>
          x.tinyasr_session_new(model, l, x.tinyasr_clock(), 1, 0, err, n),
        ),
      );
      if (!session) throw Error("session");
    } else if (data === "finish") {
      events(x.tinyasr_session_finish(session));
      x.tinyasr_session_free(session);
      session = 0;
      postMessage({ done: true, text: committed });
    } else if (data === "cancel") {
      if (session) x.tinyasr_session_free(session);
      session = 0;
    } else if (session)
      withData(data, (p) =>
        events(x.tinyasr_session_push(session, p, data.byteLength / 4)),
      );
  } catch (e) {
    postMessage({ error: e.message });
  }
};
