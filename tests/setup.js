import fs from "node:fs";
import path from "node:path";

const html = fs.readFileSync(path.resolve("index.html"), "utf8");
document.documentElement.innerHTML = html;
