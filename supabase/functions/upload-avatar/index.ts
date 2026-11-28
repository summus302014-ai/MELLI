import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return json({ error: "Нужно войти в аккаунт." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const imgbbKey = Deno.env.get("IMGBB_API_KEY");
    if (!supabaseUrl || !supabaseAnonKey || !imgbbKey) {
      return json({ error: "Сервер загрузки ещё не настроен." }, 500);
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return json({ error: "Сессия истекла. Войди снова." }, 401);

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return json({ error: "Выбери изображение." }, 400);
    if (!file.type.startsWith("image/")) return json({ error: "Можно загрузить только изображение." }, 400);
    if (file.size > 5 * 1024 * 1024) return json({ error: "Изображение должно быть не больше 5 МБ." }, 413);

    const upload = new FormData();
    upload.append("image", file, file.name || "avatar");
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(imgbbKey)}`, {
      method: "POST",
      body: upload,
    });
    const result = await response.json();
    if (!response.ok || !result?.success || !result?.data?.url) {
      return json({ error: "ImgBB не смог загрузить изображение. Попробуй другое фото." }, 502);
    }

    return json({ url: result.data.url, user_id: user.id });
  } catch (error) {
    console.error("upload-avatar:", error);
    return json({ error: "Не удалось загрузить аватарку. Попробуй ещё раз." }, 500);
  }
});
