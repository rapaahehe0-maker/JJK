const corsHeaders = {
  "Access-Control-Allow-Origin": "https://raparaja43-star.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

const encoder = new TextEncoder();
const baseUrl = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const archivePin = Deno.env.get("ARCHIVE_PIN");
const sessionSecret = Deno.env.get("ARCHIVE_SESSION_SECRET");

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function hmac(value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(sessionSecret!),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return bytesToBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

async function hash(value: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

async function checkPin(pin: string) {
  return constantTimeEqual(await hash(pin), await hash(archivePin!));
}

async function makeSession() {
  const payload = `${Math.floor(Date.now() / 1000) + 3600}.${crypto.randomUUID()}`;
  return `${payload}.${await hmac(payload)}`;
}

async function isValidSession(token: string) {
  const parts = token.split(".");
  if (parts.length !== 3 || !/^\d+$/.test(parts[0])) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  if (Number(parts[0]) < Math.floor(Date.now() / 1000)) return false;
  const expected = await hmac(payload);
  return constantTimeEqual(encoder.encode(expected), encoder.encode(parts[2]));
}

function serviceHeaders(extra: Record<string, string> = {}) {
  return { apikey: serviceKey!, Authorization: `Bearer ${serviceKey!}`, ...extra };
}

async function rest(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", serviceKey!);
  headers.set("Authorization", `Bearer ${serviceKey!}`);
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  const result = await fetch(`${baseUrl}/rest/v1/${path}`, { ...init, headers });
  if (!result.ok) throw new Error("Penyimpanan arsip gagal memproses permintaan.");
  if (result.status === 204) return null;
  return await result.json();
}

async function storageSignedUrl() {
  const objectsResponse = await fetch(`${baseUrl}/storage/v1/object/list/kenangan`, {
    method: "POST",
    headers: serviceHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefix: "", limit: 100, search: "kelulusan-smp.jpg" }),
  });
  if (!objectsResponse.ok) throw new Error("Tidak dapat memeriksa foto arsip.");
  const objects = await objectsResponse.json();
  if (!objects.some((object: { name?: string }) => object.name === "kelulusan-smp.jpg")) return null;

  const result = await fetch(`${baseUrl}/storage/v1/object/sign/kenangan/kelulusan-smp.jpg`, {
    method: "POST",
    headers: serviceHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ expiresIn: 3600 }),
  });
  if (!result.ok) throw new Error("Tidak dapat membuat tautan foto privat.");
  const data = await result.json();
  const path = data.signedURL ?? data.signedUrl;
  if (typeof path !== "string") throw new Error("Tautan foto tidak valid.");
  return path.startsWith("http") ? path : `${baseUrl}/storage/v1${path}`;
}

function getIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("cf-connecting-ip")
    || "unknown";
}

async function getIpHash(request: Request) {
  return bytesToBase64Url(await hmac(`archive-ip:${getIp(request)}`));
}

async function unlock(request: Request, body: Record<string, unknown>) {
  const pin = typeof body.pin === "string" ? body.pin : "";
  if (!/^\d{6}$/.test(pin)) return response({ error: "PIN harus terdiri dari 6 angka." }, 400);
  const ipHash = await getIpHash(request);
  const blocked = await rest("rpc/archive_ip_is_blocked", {
    method: "POST",
    body: JSON.stringify({ p_ip_hash: ipHash }),
  });
  if (blocked === true) return response({ error: "Terlalu banyak percobaan. Coba lagi setelah 15 menit." }, 429);

  if (!await checkPin(pin)) {
    await rest("rpc/archive_record_pin_failure", {
      method: "POST",
      body: JSON.stringify({ p_ip_hash: ipHash }),
    });
    return response({ error: "PIN tidak cocok." }, 401);
  }

  await rest("rpc/archive_clear_pin_failures", {
    method: "POST",
    body: JSON.stringify({ p_ip_hash: ipHash }),
  });
  return response({ session: await makeSession() });
}

async function handleAuthorized(request: Request, body: Record<string, unknown>) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!await isValidSession(token)) return response({ error: "Sesi arsip berakhir. Masukkan PIN lagi." }, 401);

  switch (body.action) {
    case "list": {
      const stories = await rest("archive_stories?select=id,title,body,created_at&order=created_at.desc");
      const photoUrl = await storageSignedUrl();
      return response({ stories, photoUrl });
    }
    case "create": {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const story = typeof body.body === "string" ? body.body.trim() : "";
      if (!title || title.length > 100 || !story || story.length > 5000) {
        return response({ error: "Judul wajib diisi (maks. 100 karakter) dan cerita maksimal 5.000 karakter." }, 400);
      }
      const rows = await rest("archive_stories?select=id,title,body,created_at", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ title, body: story }),
      });
      return response({ story: rows[0] }, 201);
    }
    case "delete": {
      const id = typeof body.id === "string" ? body.id : "";
      if (!/^[0-9a-f-]{36}$/i.test(id)) return response({ error: "ID cerita tidak valid." }, 400);
      await rest(`archive_stories?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return response({ ok: true });
    }
    case "upload": {
      let image: Uint8Array;
      if (body.image instanceof Uint8Array) {
        image = body.image;
      } else {
        const encoded = typeof body.image === "string" ? body.image : "";
        if (!encoded || encoded.length > 11_200_000) return response({ error: "Foto kosong atau lebih besar dari 8 MB." }, 400);
        try {
          image = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
        } catch {
          return response({ error: "Format data foto tidak valid." }, 400);
        }
      }
      if (image.length > 8 * 1024 * 1024 || image[0] !== 0xff || image[1] !== 0xd8 || image[2] !== 0xff) {
        return response({ error: "Pilih foto JPEG dengan ukuran maksimal 8 MB." }, 400);
      }
      const uploaded = await fetch(`${baseUrl}/storage/v1/object/kenangan/kelulusan-smp.jpg`, {
        method: "POST",
        headers: serviceHeaders({ "Content-Type": "image/jpeg", "x-upsert": "true" }),
        body: image,
      });
      if (!uploaded.ok) throw new Error("Upload foto privat gagal.");
      return response({ ok: true, photoUrl: await storageSignedUrl() });
    }
    default:
      return response({ error: "Permintaan arsip tidak dikenal." }, 400);
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.headers.get("origin") && request.headers.get("origin") !== corsHeaders["Access-Control-Allow-Origin"]) {
    return response({ error: "Origin tidak diizinkan." }, 403);
  }
  if (request.method !== "POST") return response({ error: "Metode tidak diizinkan." }, 405);
  if (!baseUrl || !serviceKey || !archivePin || !sessionSecret || sessionSecret.length < 32) {
    return response({ error: "Layanan arsip belum dikonfigurasi." }, 503);
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 11_500_000) return response({ error: "Permintaan terlalu besar." }, 413);

  let body: Record<string, unknown>;
  try {
    if (new URL(request.url).searchParams.get("action") === "upload") {
      if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "image/jpeg") {
        return response({ error: "Format unggahan harus JPEG." }, 415);
      }
      body = { action: "upload", image: new Uint8Array(await request.arrayBuffer()) };
    } else {
      body = await request.json();
    }
  } catch {
    return response({ error: "Format permintaan tidak valid." }, 400);
  }

  try {
    if (body.action === "unlock") return await unlock(request, body);
    return await handleAuthorized(request, body);
  } catch (error) {
    console.error("Archive request failed", error);
    return response({ error: error instanceof Error ? error.message : "Permintaan arsip gagal." }, 500);
  }
});
