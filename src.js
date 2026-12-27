import { Image } from "imagescript";
import bannerPng from "./assets/join-hub4u.png";

const CHANNEL_LINK = "https://t.me/hghvhffhhcjg";
const FOOTER = "Powered By ➜ 🦋 HUB4U 🦋";
const HUB_TEXT = "🦋 HUB4U 🦋";
const REACTION = "😍";

function findFilenameRange(text) {
  const lines = text.split("\n");
  let offset = 0;
  let fallback = null;
  const ext = /\.(mkv|mp4|avi|mov|m4v|webm|mpg|mpeg|ts|wmv|flv|3gp|mp3|m4a|aac|flac|wav|zip|rar|7z|pdf)$/i;
  for (const raw of lines) {
    const line = raw.replace(/\r$/, "");
    const trimmed = line.trim();
    if (/(?:FILENAME|ғɪʟᴇɴᴀᴍᴇ)\s*:/iu.test(line)) return { offset, length: line.length };
    if (ext.test(trimmed) && !/^\s*(?:⚙️?|SIZE|FILE SIZE|QUALITY)\s*:/i.test(line)) {
      const leading = line.length - line.trimStart().length;
      fallback = { offset: offset + leading, length: trimmed.length };
    }
    offset += raw.length + 1;
  }
  return fallback;
}

function overlaps(a, b) {
  return a.offset < b.offset + b.length && b.offset < a.offset + a.length;
}

function addEntity(entities, entity) {
  if (!entities.some(e => e.type === entity.type && e.offset === entity.offset && e.length === entity.length && (entity.url === undefined || e.url === entity.url))) entities.push(entity);
}

async function tg(env, method, data) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
  });
  return r.json();
}

async function makePoster(env, fileId) {
  const fileInfo = await tg(env, "getFile", { file_id: fileId });
  if (!fileInfo.ok) throw new Error(`getFile failed: ${JSON.stringify(fileInfo)}`);
  const fileUrl = `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${fileInfo.result.file_path}`;
  const photoResponse = await fetch(fileUrl);
  if (!photoResponse.ok) throw new Error(`Telegram photo download failed: ${photoResponse.status}`);

  const base = await Image.decode(await photoResponse.arrayBuffer());
  const banner = await Image.decode(bannerPng);

  // Banner width = 76% of poster width, centered, with a small bottom margin.
  const bannerWidth = Math.max(1, Math.round(base.width * 0.76));
  banner.resize({ width: bannerWidth });
  const x = Math.round((base.width - banner.width) / 2);
  const y = Math.max(0, base.height - banner.height - Math.round(base.height * 0.035));
  base.composite(banner, x, y);
  return await base.encodeJPEG(90);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) {
      return new Response("Missing BOT_TOKEN or WEBHOOK_SECRET", { status: 500 });
    }

    if (request.method === "GET" && url.searchParams.has("setup")) {
      if (url.searchParams.get("setup") !== env.WEBHOOK_SECRET) return new Response("Unauthorized", { status: 401 });
      const result = await tg(env, "setWebhook", {
        url: `${url.origin}/telegram`, secret_token: env.WEBHOOK_SECRET, allowed_updates: ["channel_post"]
      });
      return Response.json(result);
    }

    if (request.method === "POST" && url.pathname === "/telegram") {
      if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) return new Response("Unauthorized", { status: 401 });
      const update = await request.json();
      const post = update.channel_post;
      if (!post) return new Response("OK");

      const reaction = await tg(env, "setMessageReaction", {
        chat_id: post.chat.id, message_id: post.message_id, reaction: [{ type: "emoji", emoji: REACTION }]
      });
      if (!reaction.ok) console.log("REACTION ERROR", reaction);

      // Photo posts: burn the transparent JOIN HUB4U banner into the bottom-center.
      if (Array.isArray(post.photo) && post.photo.length) {
        try {
          const largest = post.photo[post.photo.length - 1];
          const output = await makePoster(env, largest.file_id);
          const originalCaption = typeof post.caption === "string" ? post.caption : "";
          let caption = originalCaption;
          if (!caption.includes(FOOTER)) caption += (caption ? "\n\n" : "") + FOOTER;

          const entities = [...(post.caption_entities || [])];
          const filename = findFilenameRange(originalCaption);
          const footerStart = caption.lastIndexOf(FOOTER);
          const hubStart = footerStart + FOOTER.indexOf(HUB_TEXT);
          const clearRanges = [{ offset: footerStart, length: FOOTER.length }];
          if (filename) clearRanges.push(filename);
          const kept = entities.filter(e => !clearRanges.some(r => overlaps(e, r)));
          if (filename) addEntity(kept, { type: "text_link", offset: filename.offset, length: filename.length, url: CHANNEL_LINK });
          addEntity(kept, { type: "text_link", offset: hubStart, length: HUB_TEXT.length, url: CHANNEL_LINK });
          addEntity(kept, { type: "bold", offset: footerStart, length: "Powered By ➜ ".length });

          const form = new FormData();
          form.set("chat_id", String(post.chat.id));
          form.set("message_id", String(post.message_id));
          form.set("media", JSON.stringify({
            type: "photo", media: "attach://poster", caption, caption_entities: kept
          }));
          form.set("poster", new Blob([output], { type: "image/jpeg" }), "hub4u-poster.jpg");
          const editResponse = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/editMessageMedia`, { method: "POST", body: form });
          const editResult = await editResponse.json();
          if (!editResult.ok) console.log("POSTER EDIT FAILED", JSON.stringify(editResult));
        } catch (err) {
          console.log("POSTER PROCESSING FAILED", String(err));
        }
        return new Response("OK");
      }

      // Text-only posts retain the filename and footer linking behavior.
      const isText = typeof post.text === "string";
      if (!isText) return new Response("OK");
      const original = post.text;
      let updated = original;
      if (!updated.includes(FOOTER)) updated += (updated ? "\n\n" : "") + FOOTER;
      const entities = [...(post.entities || [])];
      const filename = findFilenameRange(original);
      const footerStart = updated.lastIndexOf(FOOTER);
      const hubStart = footerStart + FOOTER.indexOf(HUB_TEXT);
      const ranges = [{ offset: footerStart, length: FOOTER.length }];
      if (filename) ranges.push(filename);
      const kept = entities.filter(e => !ranges.some(r => overlaps(e, r)));
      if (filename) addEntity(kept, { type: "text_link", offset: filename.offset, length: filename.length, url: CHANNEL_LINK });
      addEntity(kept, { type: "text_link", offset: hubStart, length: HUB_TEXT.length, url: CHANNEL_LINK });
      addEntity(kept, { type: "bold", offset: footerStart, length: "Powered By ➜ ".length });
      const result = await tg(env, "editMessageText", { chat_id: post.chat.id, message_id: post.message_id, text: updated, entities: kept });
      if (!result.ok) console.log("TEXT EDIT FAILED", result);
      return new Response("OK");
    }

    return new Response("HUB4U Poster Bot is running");
  }
};
