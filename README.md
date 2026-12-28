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

## 戰鬥技能（v13）

每張卡有 4 個技能，戰鬥由 AI 自動選用（下一步會加手動選技能）：

| 技能 | 來源 | 次數 |
|---|---|---|
| 普攻 | 所有怪物 | 不限 |
| 物種技 | 怪物的「外形」（`t`），例如史萊姆彈跳、龍噴火、鳥俯衝 | 2~4 次 |
| 形態技 | 卡片的「形態」，例如暗影暗襲、水晶護盾；普通形態用屬性系基礎技 | 2~3 次 |
| 必殺 | 最強的「天賦」，例如吸血、噴火、冰凍吐息 | 1 次 |

- 技能資料在 `src/data/skills.js`：照格式加一行就能新增技能，說明文字自動產生。
- 引擎在 `src/core/battle-engine.js`：`btSimulate` 一次打完，`btBattle` 一步一步（輪到玩家會暫停，手動模式用）。
- 新增外形時，到 `SPECIES_SKILL` 指定它用哪個物種技；沒指定就依屬性系（力／敏／智）用基礎技。
