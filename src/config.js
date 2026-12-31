/* =========================================================
   雲端設定（Supabase）
   填好 url 和 key，遊戲就會出現「註冊 / 登入」；留空則只用本機存檔。

   在哪裡找：Supabase 後台 → 你的專案 → Project Settings → API Keys（或左上角 Connect）
     url：Project URL，例如 https://gwsggzowjibnwbnllctz.supabase.co
     key：publishable key（sb_publishable_ 開頭）或舊版的 anon public key

   ✅ 這兩個值本來就是公開的，可以放在 GitHub 上
   ⛔ 絕對不要放 service_role / secret key
   ========================================================= */
export const CLOUD_CONFIG = {
  url: "https://gwsggzowjibnwbnllctz.supabase.co",
  key: "sb_publishable_BcOA0WlsmynG3QPYwMozIQ_cymQueNl",                                  // ← 把 publishable / anon key 貼在引號裡

  /* 玩家帳號會換成「帳號@這個網域」給 Supabase 用（不會真的寄信）。一般不用改。 */
  emailDomain: "wanguai.game"
};
