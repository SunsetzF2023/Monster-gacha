# 召喚師天梯（v31）安裝：在專案資料夾執行 python3 apply-arena.py
# 只做兩件事：① index.html 載入 src/ui/arena.js 並更新版本號 ② README 加一段說明。可以重複執行。
import re, os, sys
def rd(p): return open(p, encoding="utf-8").read()
def wr(p, s): open(p, "w", encoding="utf-8").write(s)
for f in ("index.html", "src/ui/arena.js", "supabase/arena.sql"):
    if not os.path.exists(f):
        print("❌ 找不到", f, "：請在專案資料夾（有 index.html 的那層）執行，並先把 zip 解壓縮到這裡"); sys.exit(1)
h = rd("index.html")
if "src/ui/arena.js" in h:
    print("ℹ index.html 已經載入 arena.js，略過")
else:
    m = re.search(r'<script src="src/ui/board\.js(\?v=\d+)?"></script>', h)
    if not m:
        print("❌ index.html 裡找不到 board.js 那一行，沒有修改任何東西"); sys.exit(1)
    line_start = h.rfind("\n", 0, m.start()) + 1
    indent = h[line_start:m.start()] if h[line_start:m.start()].strip() == "" else ""
    h = h[:m.end()] + "\n" + indent + '<script src="src/ui/arena.js?v=0"></script>' + h[m.end():]
    vs = [int(x) for x in re.findall(r'\?v=(\d+)"', h)]; v = max(vs) + 1
    h = re.sub(r'\?v=\d+"', '?v=%d"' % v, h)
    wr("index.html", h); print("✅ index.html 已載入 src/ui/arena.js，版本號更新為 v=%d" % v)
if os.path.exists("README.md"):
    r = rd("README.md")
    if "召喚師天梯（v31）" in r: print("ℹ README 已經有說明，略過")
    else:
        wr("README.md", r.rstrip("\n") + """

---

## 召喚師天梯（v31）

對戰頁的「勝場榜」換成**召喚師天梯**（`src/ui/arena.js`，用包裝的方式接上，沒有改 battle.js / board.js）。需要在 Supabase 執行 `supabase/arena.sql`；沒執行時積分只記在本機。

- **積分天梯**：新玩家 0 分，排第 1000 名左右。挑戰名單是排名附近、戰力相當的 5 位對手，每打完一場自動換一批。
- **計分**：勝利看我方剩餘血量（滿血 +50、75% 以上 +30、50%~75% +20、50% 以下 +15）；落敗依表現扣 10~30。對手戰力 ≥ 你的 120% ×1.3、60%~80% ×0.5、不到 60% 不出現也不給分。
- **防刷分**：最近 5 場打過的不會再出現、兩場至少隔 8 秒、每天最多計 100 場；登入時由伺服器結算（`mg_arena_result`），積分欄位有觸發器保護，玩家直接改資料改不動。
- **榮耀殿堂**：前 30 名只能觀摩。稱號：第 1 混沌、第 2 鴻蒙、第 3 太初、第 4 無極、5~10 主宰、11~20 至尊、21~25 巔峰、26~30 殿堂（改 `AR_TITLES`）。
- **最強戰力**：依防守隊總戰力排名。
- **人機召喚師**：999 位，由時間算出來，每位每 6~72 小時重新組隊；前 30 名以 UR / M 為主（改 `AR_BANDS`）。
- **已知限制**：戰鬥在手機上模擬，伺服器沒有重播驗證，有心人仍可能偽造勝負；目前靠間隔、每日上限、重複對手限制、對手戰力以伺服器記錄為準來降低風險。
""")
        print("✅ README 加入天梯說明")
print("完成。下一步：git add -A && git commit -m \"召喚師天梯\" && git push")
