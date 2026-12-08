export async function onRequestGet({ env }) {
  const data = await env.POSTS_DB.get("article_list");
  return new Response(data || "[]", {
    headers: { "Content-Type": "application/json;charset=UTF-8" }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const existing = JSON.parse((await env.POSTS_DB.get("article_list")) || "[]");
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";

    // 1. 公开统计接口（无需密码）：新 IP 阅读或下载时 +1
    if (body.action === "view" || body.action === "download") {
      const idx = existing.findIndex(item => String(item.id) === String(body.id));
      if (idx === -1) {
        return new Response(JSON.stringify({ error: "文章不存在" }), {
          status: 404,
          headers: { "Content-Type": "application/json;charset=UTF-8" }
        });
      }

      const ipKey = `stat_${body.action}_${body.id}_${ip}`;
      const hasRecorded = await env.POSTS_DB.get(ipKey);

      if (typeof existing[idx].views !== "number") {
        existing[idx].views = Math.floor(Math.random() * (83135 - 26533 + 1)) + 26533;
      }
      if (typeof existing[idx].realViews !== "number") existing[idx].realViews = 0;
      if (typeof existing[idx].downloads !== "number") existing[idx].downloads = 0;
      if (typeof existing[idx].realDownloads !== "number") existing[idx].realDownloads = 0;

      if (!hasRecorded) {
        if (body.action === "view") {
          existing[idx].views += 1;
          existing[idx].realViews += 1;
        } else {
          existing[idx].downloads += 1;
          existing[idx].realDownloads += 1;
        }
        await env.POSTS_DB.put("article_list", JSON.stringify(existing));
        await env.POSTS_DB.put(ipKey, "1");
      }

      return new Response(JSON.stringify({
        success: true,
        views: existing[idx].views,
        downloads: existing[idx].downloads
      }), {
        headers: { "Content-Type": "application/json;charset=UTF-8" }
      });
    }

    // 2. 校验后台密码（请把 123456 改成你自己的密码）
    if (body.password !== "123456") {
      return new Response(JSON.stringify({ error: "管理密码错误" }), {
        status: 401,
        headers: { "Content-Type": "application/json;charset=UTF-8" }
      });
    }

    // 3. 后台登录纯密码验证
    if (body.action === "verify") {
      return new Response(JSON.stringify({ success: true }), {
        headers: { "Content-Type": "application/json;charset=UTF-8" }
      });
    }

    // 4. 管理员同步或发布新文章
    if (body.action === "sync" && Array.isArray(body.posts)) {
      const normalized = body.posts.map(p => ({
        ...p,
        views: typeof p.views === "number" ? p.views : Math.floor(Math.random() * (83135 - 26533 + 1)) + 26533,
        realViews: typeof p.realViews === "number" ? p.realViews : 0,
        downloads: typeof p.downloads === "number" ? p.downloads : 0,
        realDownloads: typeof p.realDownloads === "number" ? p.realDownloads : 0
      }));
      await env.POSTS_DB.put("article_list", JSON.stringify(normalized));
    } else {
      existing.unshift({
        id: Date.now(),
        ...body.post,
        views: Math.floor(Math.random() * (83135 - 26533 + 1)) + 26533,
        realViews: 0,
        downloads: 0,
        realDownloads: 0,
        date: body.post?.date || new Date().toLocaleDateString("zh-CN")
      });
      await env.POSTS_DB.put("article_list", JSON.stringify(existing));
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json;charset=UTF-8" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json;charset=UTF-8" }
    });
  }
}
