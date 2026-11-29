export async function onRequestGet({ env }) {
  const data = await env.POSTS_DB.get("article_list");
  return new Response(data || "[]", {
    headers: { "Content-Type": "application/json;charset=UTF-8" }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    
    // 校验后台密码（请把 123456 改成你自己的密码）
    if (body.password !== "123456") {
      return new Response(JSON.stringify({ error: "管理密码错误" }), {
        status: 401,
        headers: { "Content-Type": "application/json;charset=UTF-8" }
      });
    }

    const existing = JSON.parse((await env.POSTS_DB.get("article_list")) || "[]");
    
    // 支持删除或更新整个列表，也支持新增单篇文章
    if (body.action === "sync" && Array.isArray(body.posts)) {
      await env.POSTS_DB.put("article_list", JSON.stringify(body.posts));
    } else {
      existing.unshift({
        id: Date.now(),
        ...body.post,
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
