import { CLOUD_CONFIG } from "../config.js";
import { $, toast } from "./util.js";
import { I18N } from "./i18n.js";
import { refresh, refreshLite } from "../main.js";
import { KEY, S, fresh, migrate, save, saveSize, setState } from "./state.js";
import { applyNote, avatarEntry, showcaseSnaps } from "../ui/social.js";
import { ownedSpecies } from "./catalog.js";
import { conflictSheet } from "../ui/account.js";
import { INFO } from "./stats.js";
import { applyTheme } from "../ui/settings.js";
import { settlePending } from "../ui/hall.js";
import { settleCodes } from "../ui/codes.js";

/* =========================================================
   雲端（Supabase）：帳號、存檔同步、好友、禮物
   直接呼叫 Supabase 的 REST API，不需要額外的程式庫
   ========================================================= */
export const SESS_KEY = "wanguai-session", META_KEY = "wanguai-sync";

export const Cloud = {
  on: !!(CLOUD_CONFIG.url && CLOUD_CONFIG.key),
  sess: null,        // { access_token, refresh_token, expires_at, user:{ id }, username }
  meta: {},          // { user, at（雲端存檔時間）, dirty（本機有未上傳的變更） }
  lastJson: "", timer: null, uploading: false, ready: false, friends: null, inbox: [], status: "",

  /* ---------- 基本 ---------- */
  init(){
    if(!this.on) return;
    try{ this.sess = JSON.parse(localStorage.getItem(SESS_KEY)); }catch(e){}
    try{ this.meta = JSON.parse(localStorage.getItem(META_KEY)) || {}; }catch(e){}
  },
  get user(){ return this.sess && this.sess.user ? this.sess.user.id : null; },
  get loggedIn(){ return this.on && !!this.user; },
  saveSess(){ if(this.sess) localStorage.setItem(SESS_KEY, JSON.stringify(this.sess)); else localStorage.removeItem(SESS_KEY); },
  saveMeta(){ localStorage.setItem(META_KEY, JSON.stringify(this.meta)); },
  emailOf(u){ return u.trim().toLowerCase() + "@" + CLOUD_CONFIG.emailDomain; },
  validUser(u){ return /^[A-Za-z0-9_]{4,20}$/.test(u.trim()); },

  async req(path, o = {}){
    const h = { apikey:CLOUD_CONFIG.key, "Content-Type":"application/json", ...(o.headers || {}) };
    if(o.auth !== false && this.sess){ await this.ensureToken(); if(this.sess) h.Authorization = "Bearer " + this.sess.access_token; }
    let res;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), o.timeoutMs || 8000) : null;
    try{ res = await fetch(CLOUD_CONFIG.url.replace(/\/$/, "") + path, { method:o.method || "GET", headers:h, body:o.body === undefined ? undefined : JSON.stringify(o.body), keepalive:!!o.keepalive, signal:ctrl ? ctrl.signal : undefined }); }
    catch(e){ throw new Error(e && e.name === "AbortError" ? "伺服器回應逾時，請稍後再試" : "連不上伺服器，請檢查網路"); }
    finally{ if(timer) clearTimeout(timer); }
    if(res.status === 540) throw new Error("雲端伺服器暫停中（Supabase 免費專案閒置一週會暫停），請通知管理員到後台按 Resume");
    const txt = await res.text(); let data = null; try{ data = txt ? JSON.parse(txt) : null; }catch(e){ data = txt; }
    if(res.status === 401 && o.auth !== false && !o.retried && this.sess){ if(await this.refresh()) return this.req(path, { ...o, retried:true }); }
    if(!res.ok){ const err = new Error(this.errText(data, res.status)); err.code = data && (data.code || data.error_code || data.error); err.status = res.status; throw err; }
    return data;
  },
  errText(d, st){
    const m = d && (d.msg || d.error_description || d.message || d.error) || ("HTTP " + st);
    const map = [
      [/invalid login credentials/i, "帳號或密碼錯誤"],
      [/already registered|already exists|user_already_exists/i, "這個帳號已經有人用了"],
      [/password should be at least|weak_password/i, "密碼太短（至少 6 個字元）"],
      [/email not confirmed/i, "伺服器還開著「Confirm email」，請管理員關掉（見 README）"],
      [/signups not allowed|signup_disabled/i, "伺服器目前不開放註冊"],
      [/rate limit|too many/i, "操作太頻繁，請稍後再試"],
      [/invalid.*email|email_address_invalid/i, "伺服器不接受目前的帳號網域，請管理員修改 config.js 的 emailDomain"],
      [/does not exist|PGRST20|42P01|42883/i, "資料表還沒建立，請管理員執行 supabase/setup.sql"],
      [/invalid api key|No API key/i, "config.js 的 key 不正確"]
    ];
    for(const [re, t] of map) if(re.test(m) || re.test(d && d.code || "")) return t;
    return m;
  },
  async ensureToken(){ if(this.sess && this.sess.expires_at && this.sess.expires_at * 1000 - 60000 < Date.now()) await this.refresh(); },
  async refresh(){
    if(!this.sess || !this.sess.refresh_token) return false;
    try{
      const d = await this.req("/auth/v1/token?grant_type=refresh_token", { method:"POST", auth:false, body:{ refresh_token:this.sess.refresh_token } });
      this.setSession(d, this.sess.username); return true;
    }catch(e){
      if(e.status === 400 || e.status === 401){ this.sess = null; this.saveSess(); toast("登入已過期，請重新登入"); refreshLite(); }
      return false;
    }
  },
  setSession(d, username){
    this.sess = { access_token:d.access_token, refresh_token:d.refresh_token, expires_at:d.expires_at || (Math.floor(Date.now() / 1000) + (d.expires_in || 3600)), user:{ id:d.user.id }, username };
    this.saveSess();
  },
  rpc(fn, args = {}){ return this.req("/rest/v1/rpc/" + fn, { method:"POST", body:args }); },

  /* ---------- 帳號 ---------- */
  async signUp(username, password){
    username = username.trim().toLowerCase();
    const d = await this.req("/auth/v1/signup", { method:"POST", auth:false, body:{ email:this.emailOf(username), password, data:{ username } } });
    if(!d || !d.access_token) throw new Error("伺服器還開著「Confirm email」，請管理員關掉（見 README）");
    this.setSession(d, username); this.ready = false;
    try{
      const uid = await this.rpc("mg_register_profile", { p_username:username, p_uid:S.uid, p_name:S.name });
      if(uid && uid !== S.uid){ S.uid = uid; toast("你的 UID 已改為 " + uid); }
      this.meta = { user:this.user, at:null, dirty:true }; this.saveMeta();
    } finally { save(); this.ready = true; }
    await this.upload(true); await this.migrateFriends(); this.ping(); this.loadUnread();
  },
  async signIn(username, password){
    username = username.trim().toLowerCase();
    const d = await this.req("/auth/v1/token?grant_type=password", { method:"POST", auth:false, body:{ email:this.emailOf(username), password } });
    this.setSession(d, username); this.ready = false;
    try{ await this.reconcile(true); } finally { this.ready = true; }
    await this.migrateFriends(); this.loadInbox().catch(() => {}); this.ping(); this.loadUnread().then(() => refreshLite()); this.loadMailUnread(); this.checkAdmin();
  },
  async signOut(){
    if(this.timer) await this.flush();
    try{ await this.req("/auth/v1/logout", { method:"POST" }); }catch(e){}
    this.sess = null; this.saveSess(); this.friends = null; this.inbox = []; this.unread = {}; this.unreadRows = []; this.stars = null; this.mailUnread = 0; this.isAdmin = false; this.meta = {}; this.saveMeta();
  },
  async changePassword(p){ await this.req("/auth/v1/user", { method:"PUT", body:{ password:p } }); },
  async profile(){ const r = await this.req(`/rest/v1/mg_profiles?select=uid,username,name&id=eq.${this.user}`); return r && r[0]; },

  /* ---------- 存檔同步 ---------- */
  touched(json){
    if(!this.loggedIn || json === this.lastJson) return;
    this.lastJson = json;
    if(!this.ready) return;        // 還在比對雲端存檔，先不要標記成「有變更」
    if(!this.meta.dirty){ this.meta.dirty = true; this.saveMeta(); }
    clearTimeout(this.timer); this.timer = setTimeout(() => this.upload(), 4000);
  },
  async flush(){ clearTimeout(this.timer); this.timer = null; if(this.meta.dirty) await this.upload(false, true); },
  async upload(force, keepalive){
    if(!this.loggedIn || this.uploading || (!force && !this.meta.dirty)) return;
    clearTimeout(this.timer); this.timer = null; this.uploading = true; this.setStatus("同步中…");
    try{
      const rows = await this.req("/rest/v1/mg_saves?on_conflict=user_id", { method:"POST", keepalive,
        headers:{ Prefer:"resolution=merge-duplicates,return=representation" }, body:{ user_id:this.user, data:S } });
      this.meta = { user:this.user, at:rows && rows[0] ? rows[0].updated_at : new Date().toISOString(), dirty:false }; this.saveMeta();
      const a = avatarEntry();
      await this.req(`/rest/v1/mg_profiles?id=eq.${this.user}`, { method:"PATCH", keepalive,
        body:{ name:S.name.slice(0, 16), lv:S.lv, avatar:a.key, species:ownedSpecies().size, opened:S.opened, showcase:showcaseSnaps() } });
      this.setStatus("已同步"); this.syncFails = 0;
    }catch(e){
      this.setStatus("同步失敗：" + e.message);
      this.syncFails = (this.syncFails || 0) + 1;
      // 連續失敗兩次以上才提醒（偶爾斷線不用嚇玩家），而且一次提醒之後 2 分鐘內不再重複
      if(this.syncFails >= 2 && Date.now() - (this.syncWarned || 0) > 120000){
        this.syncWarned = Date.now();
        const szn = typeof saveSize === "function" ? saveSize() / 1048576 : 0, sz = szn.toFixed(1), big = szn > 2 && /5000000|too large|payload|413|check constraint|mg_saves_data_check/i.test(e.message);   // 必須存檔真的很大，才說是「太大」，免得誤導玩家
        toast(big ? `⚠ 存檔太大（${sz} MB），無法同步到雲端，請熔煉用不到的卡片` : "⚠ 雲端同步失敗，進度只存在這台裝置，請檢查網路");
      }
      this.meta.dirty = true;                                   // 沒上傳成功，要記得還有變更沒同步
      if(!this.timer) this.timer = setTimeout(() => this.upload(), 30000);   // 30 秒後自動再試
    }
    finally{ this.uploading = false; }
  },
  async fetchSave(){ const r = await this.req(`/rest/v1/mg_saves?select=data,updated_at&user_id=eq.${this.user}`); return r && r[0]; },

  /* 決定用雲端還是本機的存檔 */
  async reconcile(atLogin){
    let [row, prof] = await Promise.all([this.fetchSave(), this.profile()]);
    if(!prof){   // 註冊到一半失敗時補建玩家資料
      const uid = await this.rpc("mg_register_profile", { p_username:this.sess.username || ("p" + this.user.slice(0, 8)), p_uid:S.uid, p_name:S.name });
      prof = { uid };
    }
    const fixUid = () => { if(prof && prof.uid) S.uid = prof.uid; };
    const sameUser = this.meta.user === this.user;
    const localEmpty = !S.opened && !S.cards.length;
    if(!row){ fixUid(); this.meta = { user:this.user, at:null, dirty:true }; await this.upload(true); return; }
    const remoteNewer = !sameUser || row.updated_at !== this.meta.at;
    const localDirty = sameUser && this.meta.dirty;
    if(!remoteNewer && !localDirty){ await this.syncCardsInit().catch(() => {}); return; }
    if(!remoteNewer && localDirty){ fixUid(); await this.upload(true); await this.syncCardsInit().catch(() => {}); return; }
    if(localEmpty || (sameUser && !localDirty)){ this.adopt(row, prof.uid); await this.syncCardsInit().catch(() => {}); return; }
    return new Promise(res => conflictSheet(row, async useCloud => {
      if(useCloud) this.adopt(row, prof.uid); else { fixUid(); await this.upload(true); }
      await this.syncCardsInit().catch(() => {});
      res();
    }));
  },
  adopt(row, uid){
    setState(migrate(Object.assign(fresh(), row.data))); INFO.clear(); if(uid) S.uid = uid;
    if(row.data.lang === undefined) S.lang = "zh-Hant";   // 舊的雲端存檔沒有語言欄位 → 保持繁體
    this.lastJson = JSON.stringify(S); localStorage.setItem(KEY, this.lastJson);
    this.meta = { user:this.user, at:row.updated_at, dirty:false }; this.saveMeta();
    applyTheme(); I18N.setLang(S.lang); refresh(); toast("已載入雲端存檔");
  },

  /* ---------- 好友 ---------- */
  async loadFriends(){ this.friends = await this.rpc("mg_list_friends") || []; this.friends.forEach(applyNote); return this.friends; },
  async addFriend(uid){ const r = await this.rpc("mg_add_friend", { target_uid:String(uid) }); if(r && r.ok) this.friends = null; return r || { ok:false }; },
  async removeFriend(uid){ await this.rpc("mg_remove_friend", { target_uid:String(uid) }); this.friends = null; },
  async migrateFriends(){
    for(const f of S.friends.slice()){ try{ const r = await this.addFriend(f.uid); if(r.ok) S.friends = S.friends.filter(x => x.uid !== f.uid); }catch(e){} }
    save(); try{ await this.loadFriends(); }catch(e){}
  },

  /* ---------- 伺服器權威卡牌同步 ---------- */
  async syncCardsInit(){
    if(!this.loggedIn) return;
    const missing = S.cards.filter(c => !c.cid);
    if(!missing.length) return;
    try{
      const r = await this.rpc("mg_sync_cards_init", { p_cards:missing.slice(0, 5000).map(c => ({ u:c.u, m:c.m, v:c.v || "base", sd:c.sd, no:c.no })) });
      if(r && r.ok && r.map){
        let ch = false;
        S.cards.forEach(c => { const cid = r.map[String(c.u)]; if(cid){ c.cid = cid; ch = true; } });
        if(ch) save();
      }
    }catch(e){}
  },
  async mintCards(cards){
    if(!this.loggedIn || !cards || !cards.length) return;
    try{
      const r = await this.rpc("mg_mint_cards", { p_cards:cards.map(c => ({ u:c.u, m:c.m, v:c.v || "base" })) });
      if(r && r.ok && Array.isArray(r.cards)){
        const byU = new Map(r.cards.map(x => [Number(x.u), x]));
        let ch = false;
        S.cards.forEach(c => {
          const m = byU.get(c.u);
          if(m){ c.cid = m.cid; c.sd = Number(m.sd) >>> 0; c.no = String(m.no); ch = true; }
        });
        if(ch) save();
      }
    }catch(e){}
  },
  async smeltServerCards(cids){
    if(!this.loggedIn || !cids || !cids.length) return;
    try{ await this.rpc("mg_smelt_cards", { p_card_ids:cids }); }catch(e){}
  },

  /* ---------- 禮物 ---------- */
  async sendGift(friendId, card){
    if(card.cid){
      const r = await this.rpc("mg_send_gift_v2", { p_to_id:friendId, p_card_id:card.cid });
      if(r && r.ok) return r;
      if(r && r.error) throw new Error(r.error);
    }
    await this.req("/rest/v1/mg_gifts", { method:"POST", headers:{ Prefer:"return=minimal" },
      body:{ from_id:this.user, to_id:friendId, from_name:S.name.slice(0, 16), card:{ m:card.m, v:card.v || "base", s:card.sd, fu:S.uid } } });
  },
  async loadInbox(){
    if(!this.loggedIn) return [];
    this.inbox = await this.req(`/rest/v1/mg_gifts?select=id,from_name,card,created_at&to_id=eq.${this.user}&claimed_at=is.null&order=created_at.asc&limit=50`) || [];
    refreshLite(); return this.inbox;
  },
  async claim(id){
    try{
      const r = await this.rpc("mg_claim_gift_v2", { gift_id:id });
      if(r && r.ok && r.card) return Object.assign({}, r.card, { cid:r.card_id });
      if(r && !r.ok) return null;
    }catch(e){
      if(!/PGRST202|42883/i.test((e && e.message) || "")) throw e;
    }
    return this.rpc("mg_claim_gift", { gift_id:id });
  },

  /* ---------- 在線狀態與留言 ---------- */
  unread:{}, unreadRows:[], chatOk:true,
  get totalUnread(){ return Object.values(this.unread).reduce((a, b) => a + b, 0); },
  /* 如果還沒執行 chat.sql，就安靜地關掉聊天功能，不影響其他功能 */
  noChat(e){ if(/mg_ping|mg_send_message|mg_messages|mg_mark_read|PGRST202|42883|42P01|seen_ago/i.test((e && e.message || "") + (e && e.code || ""))) this.chatOk = false; },
  async ping(){ if(!this.loggedIn || !this.chatOk) return; try{ await this.rpc("mg_ping"); }catch(e){ this.noChat(e); } },
  async loadUnread(){
    if(!this.loggedIn || !this.chatOk) return {};
    try{
      const rows = await this.req(`/rest/v1/mg_messages?select=id,from_id,body,created_at&to_id=eq.${this.user}&read_at=is.null&order=id.desc&limit=300`) || [], u = {};
      rows.forEach(r => u[r.from_id] = (u[r.from_id] || 0) + 1);
      this.unread = u; this.unreadRows = rows; return u;
    }catch(e){ this.noChat(e); return {}; }
  },
  /* 讀對話：第一次載入最近 40 則；afterId 只拿比它新的；beforeId 往上翻 */
  async conversation(friendId, o = {}){
    const me = this.user, pair = `or=(and(from_id.eq.${me},to_id.eq.${friendId}),and(from_id.eq.${friendId},to_id.eq.${me}))`, sel = "select=id,from_id,to_id,body,created_at,read_at";
    if(o.afterId) return await this.req(`/rest/v1/mg_messages?${sel}&${pair}&id=gt.${o.afterId}&order=id.asc&limit=100`) || [];
    const rows = await this.req(`/rest/v1/mg_messages?${sel}&${pair}${o.beforeId ? "&id=lt." + o.beforeId : ""}&order=id.desc&limit=40`) || [];
    return rows.reverse();
  },
  async sendMessage(uid, text){ return await this.rpc("mg_send_message", { target_uid:String(uid), msg:text }) || { ok:false }; },
  async markRead(uid){ try{ return await this.rpc("mg_mark_read", { friend_uid:String(uid) }); }catch(e){ return 0; } },
  async readState(friendId, ids){ return ids.length ? await this.req(`/rest/v1/mg_messages?select=id,read_at&from_id=eq.${this.user}&to_id=eq.${friendId}&id=in.(${ids.join(",")})`) || [] : []; },

  /* ---------- 召喚師大廳 ---------- */
  stars:null, hallOk:true,
  noHall(e){ if(/mg_listings|mg_wallet|mg_list_card|mg_buy_listing|mg_my_stars|PGRST202|42883|42P01/i.test((e && e.message || "") + (e && e.code || ""))) this.hallOk = false; },
  async myStars(){ if(!this.loggedIn || !this.hallOk) return 0; try{ this.stars = +(await this.rpc("mg_my_stars")) || 0; return this.stars; }catch(e){ this.noHall(e); return this.stars || 0; } },
  async expireListings(){ try{ await this.rpc("mg_expire_listings"); }catch(e){} },
  /* 瀏覽：只讀進行中的商品；篩選與排序在手機上做（商品數量不大） */
  async browseListings(){ return await this.req(`/rest/v1/mg_listings?select=id,seller_id,seller_name,card,price,tags,created_at,expires_at&status=eq.open&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&order=id.desc&limit=300`) || []; },
  async myListings(){ return await this.req(`/rest/v1/mg_listings?select=id,card,price,tags,created_at,expires_at,status,closed_at&seller_id=eq.${this.user}&order=id.desc&limit=60`) || []; },
  async listCard(card, price, tags, req, cid){
    if(cid){
      try{ return await this.rpc("mg_list_card_v2", { p_card_id:cid, p_price:price, p_tags:tags, p_req:req }) || { ok:false }; }
      catch(e){ if(!/PGRST202|42883/i.test((e && e.message) || "")) throw e; }
    }
    return await this.rpc("mg_list_card", { p_card:card, p_price:price, p_tags:tags, p_seller_name:S.name.slice(0, 16), p_req:req }) || { ok:false };
  },
  async listingByReq(req){ return await this.rpc("mg_listing_by_req", { p_req:req }); },
  async buyListing(id){
    try{ return await this.rpc("mg_buy_listing_v2", { p_id:id }) || { ok:false }; }
    catch(e){ if(!/PGRST202|42883/i.test((e && e.message) || "")) throw e; return await this.rpc("mg_buy_listing", { p_id:id }) || { ok:false }; }
  },
  async cancelListing(id){
    try{ return await this.rpc("mg_cancel_listing_v2", { p_id:id }) || { ok:false }; }
    catch(e){ if(!/PGRST202|42883/i.test((e && e.message) || "")) throw e; return await this.rpc("mg_cancel_listing", { p_id:id }) || { ok:false }; }
  },
  async grantStars(n){ return await this.rpc("mg_grant_stars", { p_amount:n }) || { ok:false }; },

  /* ---------- 勝場榜 ---------- */
  boardOk:true,
  noBoard(e){ if(/mg_leaderboard|mg_report_battle|mg_my_rank|\bwins\b|PGRST202|42883|42703/i.test((e && e.message || "") + (e && e.code || ""))) this.boardOk = false; },
  async reportBattle(win){ if(!this.loggedIn || !this.boardOk) return null; try{ return await this.rpc("mg_report_battle", { p_win:!!win }); }catch(e){ this.noBoard(e); return null; } },
  async leaderboard(){ return await this.rpc("mg_leaderboard") || []; },
  async myRank(){ return await this.rpc("mg_my_rank"); },

  /* ---------- 兌換碼 ---------- */
  codesOk:true,
  noCodes(e){ if(/mg_redeem_code|mg_my_codes|mg_code_pending|mg_code_delivered|PGRST202|42883|42P01/i.test((e && e.message || "") + (e && e.code || ""))) this.codesOk = false; },
  async redeemCode(code){ return await this.rpc("mg_redeem_code", { p_code:String(code || "") }) || { ok:false, error:"unknown" }; },
  async codeDelivered(id){ try{ await this.rpc("mg_code_delivered", { p_log_id:id }); }catch(e){} },
  async codePending(){ return await this.rpc("mg_code_pending") || []; },
  async myCodes(){ return await this.rpc("mg_my_codes") || []; },

  /* ---------- 信箱（開發團隊的信、禮物歷史） ---------- */
  mailOk:true, mailUnread:0,
  noMail(e){ if(/mg_mailbox|mg_mail_claim|mg_mail_unread|mg_gift_history|PGRST202|42883|42P01/i.test((e && e.message || "") + (e && e.code || ""))) this.mailOk = false; },
  async mailbox(){ return await this.rpc("mg_mailbox", { p_limit:80 }) || []; },
  async mailClaim(id){ return await this.rpc("mg_mail_claim", { p_id:id }) || { ok:false, error:"unknown" }; },
  async giftHistory(){ return await this.rpc("mg_gift_history", { p_limit:80 }) || []; },
  async loadMailUnread(){
    if(!this.loggedIn || !this.mailOk) return 0;
    try{ this.mailUnread = +(await this.rpc("mg_mail_unread")) || 0; }catch(e){ this.noMail(e); this.mailUnread = 0; }
    refreshLite(); return this.mailUnread;
  },

  /* ---------- 管理員身分：只由資料庫決定，結果只放在記憶體（不存進存檔，改存檔無法偽造） ---------- */
  isAdmin:false,
  async checkAdmin(){
    this.isAdmin = false; if(!this.loggedIn) return false;
    try{ this.isAdmin = (await this.rpc("mg_is_admin")) === true; }catch(e){ this.isAdmin = false; }
    return this.isAdmin;
  },

  /* ---------- 立繪（發布到雲端） ---------- */
  artOk:true,
  noArt(e){ if(/mg_art|monster-art|PGRST202|42883|42P01|Bucket not found/i.test((e && e.message || "") + (e && e.code || ""))) this.artOk = false; },
  artUrl(file, ver){ return CLOUD_CONFIG.url.replace(/\/$/, "") + "/storage/v1/object/public/monster-art/" + encodeURIComponent(file) + (ver ? "?v=" + ver : ""); },
  async artList(){ return await this.rpc("mg_art_list") || []; },          // 不需要登入，所有玩家啟動時都會讀
  /* 上傳 PNG 到儲存桶（只有管理員有權限，資料庫那邊會再擋一次）；已經存在就覆蓋 */
  async artUpload(file, blob){
    if(!this.sess) throw new Error("請先登入");
    await this.ensureToken();
    let res;
    try{ res = await fetch(CLOUD_CONFIG.url.replace(/\/$/, "") + "/storage/v1/object/monster-art/" + encodeURIComponent(file), { method:"POST",
      headers:{ apikey:CLOUD_CONFIG.key, Authorization:"Bearer " + this.sess.access_token, "Content-Type":"image/png", "x-upsert":"true", "cache-control":"3600" }, body:blob }); }
    catch(e){ throw new Error("上傳時斷線了，請檢查網路後再按一次「發布」"); }
    if(!res.ok){ let t = ""; try{ t = (await res.json()).message || ""; }catch(e){} throw new Error(res.status === 403 || res.status === 401 ? "沒有上傳權限（需要管理員）" : res.status === 413 ? "圖片太大（上限 60 KB）" : t || "上傳失敗（" + res.status + "）"); }
  },
  async artPublish(mid, file){ return await this.rpc("mg_art_publish", { p_mid:mid, p_file:file }) || { ok:false, error:"unknown" }; },
  async artRemove(mid){ return await this.rpc("mg_art_remove", { p_mid:mid }) || { ok:false, error:"unknown" }; },

  setStatus(t){ this.status = t; const e = $("ac-status"); if(e) e.textContent = t; },

  /* 開啟遊戲時 */
  async start(){
    this.lastJson = JSON.stringify(S);
    if(!this.loggedIn){ this.ready = true; return; }
    try{ await this.reconcile(); this.setStatus(this.meta.dirty ? "等待上傳" : "已同步"); }
    catch(e){ this.setStatus("同步失敗：" + e.message); toast("雲端同步失敗：" + e.message); }
    this.ready = true;
    this.loadInbox().catch(() => {});
    if(typeof settlePending === "function") setTimeout(settlePending, 1500);
    if(typeof settleCodes === "function") setTimeout(settleCodes, 2500);
    this.checkAdmin();
    this.loadMailUnread();
    this.ping(); this.loadFriends().catch(() => {}); this.loadUnread().then(() => { refreshLite(); if(this.totalUnread) toast(`你有 ${this.totalUnread} 則新留言`); });
  },

  /* ---------- 檢查伺服器設定 ---------- */
  async diagnose(){
    const out = [];
    try{
      const st = await this.req("/auth/v1/settings", { auth:false });
      out.push(["連線", true, "可以連上 Supabase"]);
      out.push(["Confirm email 已關閉", !!st.mailer_autoconfirm, st.mailer_autoconfirm ? "玩家註冊後可以直接登入" : "請到 Authentication → Sign In / Providers → Email 關閉 Confirm email"]);
      out.push(["允許註冊", !st.disable_signup, st.disable_signup ? "請到 Authentication 開啟 Allow new users to sign up" : "可以註冊新帳號"]);
    }catch(e){ out.push(["連線", false, e.message]); return out; }
    try{ await this.req("/rest/v1/mg_saves?select=user_id&limit=1", { auth:false }); out.push(["資料表", true, "已建立"]); }
    catch(e){ out.push(["資料表", false, "請執行 supabase/setup.sql（" + e.message + "）"]); }
    try{ await this.req("/rest/v1/mg_messages?select=id&limit=1", { auth:false }); out.push(["聊天資料表", true, "已建立"]); }
    catch(e){ const ok = /JWT|401|permission|row-level/i.test(e.message); out.push(["聊天資料表", ok, ok ? "已建立" : "請執行 supabase/chat.sql（" + e.message + "）"]); }
    try{ await this.req("/rest/v1/mg_listings?select=id&limit=1", { auth:false }); out.push(["大廳資料表", true, "已建立"]); }
    catch(e){ const ok = /JWT|401|permission|row-level/i.test(e.message); out.push(["大廳資料表", ok, ok ? "已建立" : "請執行 supabase/hall.sql（" + e.message + "）"]); }
    try{ await this.rpc("mg_my_rank"); out.push(["勝場榜", true, "已啟用"]); }
    catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["勝場榜", ok, ok ? "需要登入才能檢查" : "請執行 supabase/board.sql（" + e.message + "）"]); }
    try{ await this.rpc("mg_my_codes"); out.push(["兌換碼", true, "已啟用"]); }
    catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["兌換碼", ok, ok ? "需要登入才能檢查" : "請執行 supabase/codes.sql（" + e.message + "）"]); }
    try{ await this.rpc("mg_mail_unread"); out.push(["信箱", true, "已啟用"]); }
    catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["信箱", ok, ok ? "需要登入才能檢查" : "請執行 supabase/mail.sql（" + e.message + "）"]); }
    try{ await this.rpc("mg_art_list"); out.push(["立繪發布", true, "已啟用"]); }
    catch(e){ out.push(["立繪發布", false, "請執行 supabase/art.sql（" + e.message + "）"]); }
    return out;
  }
};
Cloud.init();
