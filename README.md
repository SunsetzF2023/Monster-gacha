# 萬怪之一 · Monster Gacha

從手遊史上的所有怪物中抽一隻！像素風抽卡收集遊戲，純網頁，不需要伺服器。

- 89 隻怪物 × 9 種形態 = **795 格圖鑑**
- 37 個怪物組合，集齊可領卡包
- 一鍵開包：所有卡包一次開完，直接看總結
- 淺色 / 深色 / 跟隨系統
- 語言：繁體中文 / 简体中文（設定 → 語言，第一次進來會依瀏覽器語言自動選）
- 雲端帳號（自訂帳號密碼）：換手機繼續玩、好友雙向同步、禮物直接寄到禮物箱
- 好友（直接輸入 UID）、送卡、分享連結
- 命運之輪：轉世包、前世包，輸入任何名字算命
- 25 種卡包：主題包、史萊姆包、午夜包、雙子包、全家福包、賭狗包……

---

## 資料夾結構

```
monster-gacha/
├─ index.html                 ← 網頁入口（決定載入哪些檔案）
├─ supabase/setup.sql         ← 雲端資料庫設定（在 Supabase 執行一次）
├─ README.md                  ← 這份說明
├─ assets/                    ← 外觀相關
│  ├─ css/
│  │  ├─ base.css             ← 配色（淺色、深色）、按鈕等通用樣式
│  │  ├─ cards.css            ← 卡包、卡牌外觀
│  │  ├─ pages.css            ← 主頁、圖鑑、收集進度、獎盃、市場、底部導航
│  │  └─ overlays.css         ← 彈窗、卡片詳情、開包演出
│  └─ icons/favicon.svg       ← 瀏覽器分頁小圖示
└─ src/                       ← 程式
   ├─ config.js               ← ★ 雲端設定（填 Supabase key）
   ├─ data/                   ← ★ 遊戲內容（平常更新只需要改這裡）
   │  ├─ registry.js          ← 登記用的函式（不用改）
   │  ├─ monsters/            ← ★ 怪物，一款遊戲（或一組遊戲）一個檔
   │  │  ├─ angry-birds.js
   │  │  ├─ classic-mobile.js
   │  │  └─ terraria.js
   │  ├─ groups.js            ← 跨遊戲的怪物組合
   │  ├─ packs.js             ← 卡包
   │  ├─ variants.js          ← 形態（迷你、巨型、異色……）
   │  ├─ sprites.js           ← 像素模板（怪物的外形）
   │  └─ flavor.js            ← 特性、台詞等文字
   ├─ core/                   ← 遊戲邏輯（機率、存檔、音效、繪圖、語言）
   │  └─ i18n.js              ← 語言：繁→簡即時轉換（字庫來自 OpenCC）
   ├─ ui/                     ← 各個畫面（bulk.js 是一鍵開包）
   └─ main.js                 ← 啟動
```

> **只想加怪物？** 只要碰 `src/data/` 就好，其他資料夾不用管。

---

## 常見更新

### 1. 在現有遊戲加一隻怪物

打開對應的檔案，例如 `src/data/monsters/terraria.js`，在 `monsters: [ ... ]` 裡加一行：

```js
{ id:"ter-slime-lava", n:"岩漿史萊姆", r:"SR", t:"blob", c:["#ff6a00","#ffb070","#000"], d:"住在地獄，摸了會燙手。", s:"hell", p:"地獄" },
```

| 欄位 | 意思 | 例子 |
|---|---|---|
| `id` | 代號，存檔用。**發布後不要改**，也不能和別隻重複 | `"ter-slime-lava"` |
| `n` | 顯示名稱，可以隨時改 | `"岩漿史萊姆"` |
| `r` | 稀有度：`N` `R` `SR` `SSR` `UR` | `"SR"` |
| `t` | 外形（像素模板），見下方清單 | `"blob"` |
| `c` | 三個顏色：主色、副色、點綴色 | `["#ff6a00","#ffb070","#000"]` |
| `d` | 簡介 | |
| `k` | 選填：`"critter"` 小動物 / `"boss"` 頭目 | |
| `gold` | 選填：`1` 表示本身是金色怪物 | |
| `s` | 選填：卡面背景場景（不填就用遊戲預設） | `"hell"` |
| `p` | 選填：出沒地點文字 | `"地獄"` |
| `q` | 選填：專屬台詞 | |

**可用外形 `t`**：blob 史萊姆、kingblob 戴王冠的史萊姆、pig 豬、bird 鳥、zombie 殭屍、big 巨人、creeper 苦力怕、dragon 龍、marine 盔甲戰士、goblin 哥布林、crew 太空人、skel 骷髏、monkey 猴子、bunny 兔子、fish 魚、eye 眼球、bat 蝙蝠、bee 蜜蜂、worm 蠕蟲、ghost 幽靈、frog 青蛙、butterfly 蝴蝶、lord 巨大頭目、plant 食人花、mimic 寶箱怪、hood 斗篷法師

**可用場景 `s`**：field 草原、sky 豬島、lawn 草坪、village 村莊、arena 競技場、blocks 方塊、space 太空、jungle 叢林、ocean 海洋、cave 洞穴、corrupt 腐化、crimson 猩紅、hell 地獄、snow 雪原、desert 沙漠、dungeon 地牢、night 夜晚

加一隻怪物，圖鑑會自動多出 9 格（每種形態一格）。

### 2. 加一款新遊戲

1. 複製 `src/data/monsters/angry-birds.js`，改名，例如 `pokemon-go.js`
2. 改裡面的遊戲名稱、場景、怪物
3. 打開 `index.html`，在「① 資料」那段加一行：
   ```html
   <script src="src/data/monsters/pokemon-go.js"></script>
   ```
   要加在 `groups.js` 那行**上面**。

想要這款遊戲的主題卡包，就在 `src/data/packs.js` 加一個，`games:["遊戲名稱"]`，並加上 `theme:1`。

### 3. 加一個怪物組合

在怪物檔的 `groups: [ ... ]`，或在 `src/data/groups.js` 加：

```js
{ id:"g-lava", n:"熔岩小隊", scene:"hell", members:["ter-fire-imp","ter-hellbat","ter-slime-lava"] },
```

- `members` 放 2~5 隻怪物的 `id`
- 獎勵預設是「黃金包 × 成員數」，想自訂就加 `reward:{ legend:1, gold:2 }`

### 4. 加一個像素外形

在 `src/data/sprites.js` 照格式加一個 12×12 的圖。每行 12 個字元：

| 字元 | 意思 |
|---|---|
| `.` | 透明 |
| `1` `2` `3` | 怪物的主色、副色、點綴色 |
| `k` | 黑色 |
| `w` | 白色 |

### 5. 語言（繁體 / 简体）

- 玩家在 **設定 → 語言** 切換「繁體中文 / 简体中文」；第一次進來會依瀏覽器語言自動選（簡體地區 → 简体中文，其餘 → 繁體中文），舊存檔保持繁體。
- 程式裡的文字**照常寫繁體就好**，簡體是 `src/core/i18n.js` 用詞庫即時轉出來的，不用另外維護一份。
- 轉換只改畫面上顯示的字，不改存檔與 id；圖鑑搜尋兩邊都轉成簡體再比，打繁體或简体都搜得到。
- 不想被轉換的地方（例如語言選項按鈕本身）加 `translate="no"`。
- 詞庫來自 OpenCC（Apache-2.0，`TSCharacters` / `TSPhrases` / `TWPhrasesRev`，已含台灣用語→大陸用語），少數遊戲用語的覆寫寫在 `i18n.js` 的 `I18N_TS_OVERRIDES`。

---

## 在電腦上試玩

直接雙擊 `index.html` 就能玩。改完檔案，重新整理網頁就能看到效果。

如果畫面空白或不對勁，按 **F12 → Console** 看看有沒有紅字。常見原因是少了逗號、引號或括號。遊戲也會在 Console 提示重複的 id，或打錯的模板名稱。

---

## 發布到 GitHub Pages

1. 在 GitHub 新建一個 **public** repo，例如 `monster-gacha`
2. 進入 repo → **Add file → Upload files**
3. 把解壓後的資料夾**裡面的所有東西**（`index.html`、`README.md`、`assets`、`src`）一起拖進去，按 **Commit changes**
4. **Settings → Pages → Branch** 選 `main`、資料夾選 `/ (root)`，按 **Save**
5. 等一兩分鐘，網址是 `https://你的帳號.github.io/monster-gacha/`

之後更新：在 GitHub 網頁上點開檔案，按鉛筆圖示編輯，再按 Commit。或者重新上傳覆蓋同名檔案。手機看不到更新時，等幾分鐘或強制重新整理。

---

## 注意

- **存檔在玩家自己的瀏覽器裡**。換手機要用「設定 → 存檔 → 複製 / 匯入」。
- **怪物的 `id`、形態的 `id` 發布後不要改**，否則玩家的舊卡會對不上。
- 沒有伺服器，所以**好友列表存在各自的手機裡**：A 加了 B，B 也要加 A 一次，雙方才會互相看到。點對方的邀請連結會自動加好友。
- 卡包的設定欄位（只開某些外形、某些場景、組合包、雙子包、必出 UR 等）寫在 `src/data/packs.js` 最上面的說明裡。
- 遊戲裡的怪物名稱與造型屬於各遊戲公司。自己和朋友玩問題不大，公開推廣或營利前，建議改成原創設計。

---

## 開啟雲端帳號（Supabase）

只需要做一次：

1. **建資料表**：Supabase 後台 → **SQL Editor** → New query → 把 `supabase/setup.sql` 整份貼上 → **Run**
2. **關掉信箱驗證**：**Authentication → Sign In / Providers → Email** → 把 **Confirm email** 關掉 → Save
   （玩家帳號不需要真的信箱，所以一定要關，不然註冊後無法登入）
3. **確認允許註冊**：同一區的 **Allow new users to sign up** 要開著
4. **填 key**：後台 **Project Settings → API Keys**（或左上 **Connect**），複製 **publishable key**（`sb_publishable_` 開頭）或舊版 **anon public** key，貼到 `src/config.js` 的 `key: ""` 引號裡
5. 上傳到 GitHub，打開遊戲 → **設定 → 雲端連線檢查**，四項都打勾就完成了

⛔ 不要把 **service_role / secret key** 放進任何檔案。publishable / anon key 是公開的，放 GitHub 沒問題。

### 玩家怎麼用
- **我的 → 登入 / 註冊雲端帳號**。帳號 4~20 個英文字母、數字或底線，密碼至少 6 個字元。
- 註冊時，這台裝置目前的進度會上傳。之後會自動同步（操作後約 4 秒上傳，切到背景時也會上傳）。
- 換手機：在新手機登入同一個帳號，就會載入雲端存檔。兩邊進度不同時，會讓玩家選要用哪一份。
- 登入後用 UID 加好友是**雙向**的；送卡會直接寄到對方的「禮物」箱。
- **帳號沒有綁信箱，忘記密碼無法找回。** 管理員可以在後台 Authentication → Users 刪掉帳號讓玩家重新註冊。

### 注意
- Supabase 免費專案如果**一週沒有人使用會自動暫停**，遊戲會顯示「雲端伺服器暫停中」。到後台按 **Resume project** 就能恢復，資料不會不見。
- 沒填 key 時，遊戲照常運作，只是存檔留在本機。

---

## 稀有度與對戰（v8）

**8 級稀有度**：N 普通（灰）→ R 稀有（藍）→ SR 超稀有（綠）→ SSR 極稀有（金）→ E 史詩（紫）→ L 傳說（粉）→ UR 究極（七彩）→ M 神話（紅）

- 稀有度跟著「怪物本身」走，形態只影響外觀和一點屬性：雜兵最高 SSR、精英 E、頭目 L / UR，只有最終頭目和彩蛋怪物是 M。
- 天賦由稀有度保證：UR 一定有 UR 天賦，N 不會有 SSR 天賦。戰力 = 天賦 70% + 屬性 30%。
- 機率隨等級慢慢提高（Lv1 → Lv200），在 `src/core/gacha.js` 最上面的 `RATE_LV1` / `RATE_MAX` 調整。
- 新增怪物時，在怪物檔填 `r:"E"`、`r:"L"`、`r:"M"` 就行。

**放置對決**（`src/ui/battle.js`）：
- 配將：選 3 張卡當防守隊；登入雲端後，好友挑戰你時打的就是這隊（不用在線）。
- 好友挑戰：每天前 5 場勝利有基礎包，前 10 場有碎片。
- 怪物塔：單機 50 層，首次通關有卡包。敵人強度在 `btTowerTeam` / `btScale`。
- 戰鬥規則（傷害公式、天賦效果）全部在 `btSimulate`，同樣的隊伍加同樣的 seed 結果永遠一樣。

---

## 戰鬥技能與 AP（v14）

每張卡有 4 個技能，戰鬥用 **AP（能量點）** 控制：開場 3 點、上限 6 點，每回合回 1 點；普攻不花點數，還會多回 1 點。

| 技能 | 來源 | AP 消耗 |
|---|---|---|
| 普攻 | 所有怪物 | 0（回 +1） |
| 物種技 | 怪物的「外形」（`t`），例如史萊姆彈跳、龍噴火、鳥俯衝 | 1 |
| 形態技 | 卡片的「形態」，例如暗影暗襲、水晶護盾；普通形態用屬性系基礎技 | 2 |
| 必殺 | 最強的「天賦」，例如吸血、噴火、冰凍吐息 | 4，而且一場只能用 1 次 |

戰鬥可以「自動」（AI 幫你選）或「手動」（自己選技能和目標，面板會顯示預估傷害和 AI 建議），戰鬥中隨時可以切換。

- 技能資料在 `src/data/skills.js`：照格式加一行就能新增技能，說明文字自動產生。AP 消耗依分類決定（`AP_COST`），個別技能可以寫 `cost` 覆蓋。
- 引擎在 `src/core/battle-engine.js`：`btSimulate` 一次打完，`btBattle` 一步一步（輪到玩家會暫停，手動模式用）。
- 新增外形時，到 `SPECIES_SKILL` 指定它用哪個物種技；沒指定就依屬性系（力／敏／智）用基礎技。

---

## 召喚師大廳（v15）

玩家之間買賣卡片，用「流星碎片」交易。**需要登入雲端帳號，而且要先在 Supabase 執行 `supabase/hall.sql`。**

- 上架：選一張卡、標價（1 ~ 999,999），每人最多同時 10 張，已收藏的卡不能上架；3 天沒賣掉自動退回禮物箱。
- 購買：資料庫一次完成扣款、賣家入帳（扣 5% 手續費）、標記售出、卡片寄到買家禮物箱。
- 分類：稀有度、世界、屬性系（力／敏／智）、形態、壽命，搜尋名稱／世界／天賦；排序有最新、即將下架、價格、戰力、稀有度。
- 流星碎片的餘額存在伺服器（`mg_wallet`），玩家改不了。**目前還沒有任何獲得碎片的方式**，測試時可以把自己加進 `mg_admins`，再點大廳右上角的數字領取。
- 上架時卡片會先移出存檔，如果中途斷線，遊戲會向伺服器確認結果，不會複製也不會弄丟卡片（`S.pendSell`）。

---

## 勝場榜與人機召喚師（v16）

**勝場榜**：對戰頁新增「勝場榜」，每 5 分鐘刷新，列出勝場最多的 30 位召喚師，可以直接挑戰他們的防守隊。
- 真人玩家的勝場存在伺服器（需要執行 `supabase/board.sql`，並登入雲端帳號）。好友挑戰和榜單挑戰會計入，怪物塔不計。
- 為了防灌勝場：兩場之間至少隔 6 秒，每人每天最多計 300 場。

**人機召喚師（NPC）**（`src/core/npc.js`）：讓榜單和對戰不會冷清。
- 沒有存在資料庫裡，全部由「現在的時間」算出來：每個 NPC 有固定的出生時間、個性（肝帝、上班族、學生、夜貓、佛系、週末戰士、新手）和作息，等級、勝場、陣容都隨時間成長，每個人看到的都一樣。
- 陣容用「開了多少包」照真實機率算，所以 Lv100 的 NPC 打起來就像 Lv100 的玩家。
- 名字模仿真人網名（預設名、拼音、英文、廣東話、迷因、火星文……），在 `NPC_NAMES` 裡加詞就能變多。
- 榜單上會標示「人機」，不會冒充真人。
- 調整成長速度：`NPC_PACE`；NPC 數量：`NPC_COUNT`。

---

## 升級獎勵、升級動畫、長按領取（v21）

- **升級獎勵**：每升一級送 **5 個基礎包**（`LV_BASE_PACKS`，在 `src/core/gacha.js`），主題包、變異包、幸運包、黃金包、傳說包照舊另外送。Lv1~Lv100 大致自給自足；之後升級需要的包越來越多，要靠貨架、大廳、兌換補。
- **升級動畫**（`src/ui/lvup.js`）：升級時寶箱打開，卡包一個接一個彈出、落進主頁的卡包托盤。一次升很多級會把同種類合併（最多 8 種）。卡包早就在存檔裡了，動畫只是演出。在其他頁面升級的，回主頁時補播。系統設定「減少動態效果」時改用原本的彈窗。
- **一鍵開包**：只開按下去當下手上有的卡包，升級送的留在托盤裡，不再連鎖開下去（否則每級送 5 包會一路滾到 Lv300 以上）。
- **長按領取全部**（市場）：黃金包按住約 0.65 秒領光所有待領的；基礎包輕點領 1 包，長按領光庫存。
- **轉世包／前世包**：開包畫面左上角有「← 返回」，結果頁也有「返回」，返回會回到你原本所在的頁面。轉世不給經驗，所以不再顯示「exp +N」。

---

## 一鍵領取（v23）

收集進度頁：「怪物組合」標題旁有「一鍵領取（N）」，會把所有已集齊、還沒領的組合一次領完；另外有「形態集齊」一列，可以一次領取所有集齊全部形態的物種。單組、單隻的領取按鈕仍然保留。領取時會重新計算，不會重複領。

---

## 兌換碼（v24）

玩家在 **設定 → 兌換碼** 輸入，必須登入雲端帳號。檢查、次數、「註冊 N 天內才能領」都在資料庫裡判斷，手機上改不了。需要先在 Supabase 執行 `supabase/codes.sql`。

**新增兌換碼**：Supabase 後台 → Table Editor → `mg_codes` → Insert row：

| 欄位 | 意思 | 例子 |
|---|---|---|
| `code` | 兌換碼（一定要大寫） | `NEWBIE1000` |
| `title` | 顯示給玩家看的名稱 | `新手千抽` |
| `rewards` | 獎勵（JSON） | `{"basic":1000,"gold":10}` |
| `max_uses` | 全服總共可用幾次，空白 = 不限 | `500` |
| `per_user` | 每個帳號可以領幾次 | `1` |
| `new_only_days` | 只限註冊幾天內的帳號，空白 = 不限 | `7` |
| `starts_at` / `expires_at` | 開始／到期時間，空白 = 不限（節日碼用） | `2027-02-01` |
| `active` | 關掉就失效 | `true` |

**卡包代號**：`basic` 基礎包、`gold` 黃金包、`legend` 傳說包、`lucky` 幸運包、`super` 超稀有包、`variant` 變異包、`boss` 頭目包、`critter` 小動物包、`slime` 史萊姆包、`mini` 迷你包、`ancient` 遠古包、`twin` 雙子包、`night` 午夜包、`gamble` 賭狗包、`africa` 非酋包，以及各遊戲主題包（`terraria`、`pvz`、`angry`、`dq`、`clash`、`craft`、`genshin`、`pokemon`、`cats`、`kungfu`、`space`）。不存在的名稱會被忽略。

兌換紀錄在 `mg_code_log` 表，可以看到誰在什麼時候用了哪組碼。連續輸入錯誤 8 次會鎖 15 分鐘。

---

## 信箱（v25）

主頁右下角的「禮物」改名「信箱」，有三個分頁：**收件匣**（開發團隊的信、還沒領的好友與大廳禮物）、**歷史**（領過的信、好友送卡的紀錄、你送出的卡）、**兌換紀錄**（兌換碼的名稱、時間、每種卡包的數量）。需要先在 Supabase 執行 `supabase/mail.sql`。

**給玩家發信**：Supabase 後台 → Table Editor → `mg_mail` → Insert row，填：

| 欄位 | 意思 | 例子 |
|---|---|---|
| `to_uid` | 收信玩家的 UID（遊戲「我的」頁面看得到）；**空白 = 發給所有人** | `12345678` |
| `title` | 標題 | `維護補償` |
| `body` | 內容 | `感謝您的耐心等待，請收下補償。` |
| `rewards` | 卡包附件（JSON）；沒有附件填 `{}` | `{"basic":100,"gold":5}` |

卡包代號見兌換碼那一節。其他欄位（`kind` 預設 `dev`、`from_name` 預設「開發團隊」）不用填。

**規則**：每封信保留 30 天，過期沒領就消失，領過的留在歷史裡。全服信件只給「發信之後才註冊」的帳號看到（新玩家不會一進來就有一堆舊補償）。每封信每個帳號只能領一次。填錯 UID 會直接報錯，不會寄丟。

好友送卡、大廳買賣的歷史直接讀原本的禮物表，所以**更新之前領過的舊禮物沒有紀錄**，從更新後才開始累積。

---

## 開包上限與存檔保護（v26）

- **單次最多開 1000 包**（`OPEN_MAX`，在 `src/core/gacha.js`）：一鍵開包、10 連開、「全部開完」都一樣。超過的留在背包，下次再開。按鈕會顯示「開 1000 包（共 10,000）」。
- **一鍵開包不再凍結畫面**：每 40 包讓出一次畫面，並顯示「正在開啟 360 / 1000 包……」。
- **開包變快**：原本每開一包就把所有卡片重新掃一遍，卡片越多越慢（1 萬包要 89 秒），現在只掃一次（1 萬包 0.7 秒）。
- **存檔失敗不再沉默**：本機存不下（瀏覽器的 localStorage 約 5 MB，微信內建瀏覽器可能更小）會立刻彈出警告並引導玩家去熔煉；雲端同步失敗也會提醒，並且 30 秒後自動重試。
- 雲端存檔上限從 5 MB 提高到 20 MB（見 `supabase/save-limit.sql`）。

**已知限制**：存檔大小主要取決於卡片數量（每張約 100 位元組）。玩家分很多次累積到 3 萬張卡，存檔仍會超過部分瀏覽器的上限。目前靠警告與熔煉處理；若要根治，需要縮小每張卡的存檔格式（`no`、`t` 兩個欄位可以不存），這會改動存檔格式，尚未做。

---

## 立繪（v28）

怪物可以有 **48×48 的高細節立繪**，優先於原本程式畫的 16×16 像素圖；沒有立繪的怪物完全不受影響。

- 立繪檔放 `assets/art/怪物id.png`，清單在 `assets/art/art.json`（`{ "怪物id": { "f":"檔名.png", "v":版本號 } }`）。遊戲啟動時讀取，有就用。
- **形態自動產生**：只要一張普通形態，24 個形態（暗影、水晶、黃金、星空、烈焰……）和迷你／巨型的大小，全部由濾鏡自動套上。
- **還原**：從 `art.json` 刪掉那一行，就回到原本的像素圖。

**怎麼新增立繪**：
1. 用 Gemini 生圖：單一角色、背景是透明或純洋紅 `#FF00FF`（白底也可以）。
2. 用管理員帳號登入，**設定 → 立繪工具**（只有 `mg_admins` 名單裡的帳號看得到；新增管理員見 `supabase/admin.sql`）。
3. 搜尋怪物、選圖片，工具會自動去背、裁切、縮成 48×48，並預覽卡面與所有形態。
4. 滿意就按「下載」，把 PNG 放進 `assets/art/`，再按「下載 art.json」替換原檔，推上去。

**處理方式**：去背 → 裁切 → 縮小（Lanczos）。預設**不限色、不補描邊**，因為這兩個會弄丟小面積的重要顏色（公子的藍眼睛、月亮領主發光的青色）。需要時在面板裡可以打開。

**生圖提示詞**（把 SUBJECT 換掉）：

```
Create ONE single pixel art game character sprite. This is a sprite sheet asset, NOT a card, NOT a poster, NOT a scene.
SUBJECT: [角色描述]
STRICT RULES - the output must contain ONLY the character:
- NO card frame, NO border, NO label, NO text, NO numbers, NO UI, NO watermark
- NO background scenery, NO sky, NO ground, NO shadow, NO floor
- The background must be ONE perfectly flat solid color: pure magenta #FF00FF (or fully transparent)
- Do NOT use magenta or pink anywhere inside the character
STYLE: pixel art, 16-bit JRPG, chibi proportions, front view, idle pose, clean 1-pixel outline in a darker shade of the character's own colors (never pure black), flat shading with 2 tones plus 1 highlight, light from top-left, at most 20 colors, no anti-aliasing, no gradients, no blur
COMPOSITION: character centered, filling about 85% of the canvas height, square canvas, 1024x1024 PNG, drawn on a 64x64 grid scaled up exactly 16x
```

**已知限制**：新立繪比舊怪物精細很多，兩者並排時風格不一致，要全部換掉才會統一。

---

## 開發者身分（v29）

立繪工具只有**資料庫認定的管理員**才看得到。身分存在 `mg_admins` 表，由 `mg_is_admin()` 判斷，**不存在玩家的存檔裡**，所以改存檔、改網址都偽造不了；舊版用網址 `#dev` 開啟的方式已經移除。

**新增管理員**：到 `supabase/admin.sql` 最下面，把 `target text := '57372273'` 的 UID 換成對方的 8 位數 UID（對方要先在遊戲裡註冊並登入過一次），整份重新執行。

立繪工具本身不會寫入伺服器，只是在自己的手機上處理圖片再下載成檔案；真正決定玩家看到什麼的是你推到 GitHub 的內容。
