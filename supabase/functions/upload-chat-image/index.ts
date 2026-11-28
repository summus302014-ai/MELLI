import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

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
    if (!(file instanceof File)) return json({ error: "Выбери фото." }, 400);
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) return json({ error: "Подойдут JPG, PNG, WebP или GIF." }, 400);
    if (file.size > 8 * 1024 * 1024) return json({ error: "Фото должно быть не больше 8 МБ." }, 413);

    const upload = new FormData();
    upload.append("image", file, file.name || "chat-image");
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(imgbbKey)}`, {
      method: "POST",
      body: upload,
    });
    const result = await response.json();
    if (!response.ok || !result?.success || !result?.data?.url) {
      return json({ error: "ImgBB не смог загрузить фото. Попробуй другое изображение." }, 502);
    }

    return json({ url: result.data.url, user_id: user.id });
  } catch (error) {
    console.error("upload-chat-image:", error);
    return json({ error: "Не удалось загрузить фото. Попробуй ещё раз." }, 500);
  }
});
