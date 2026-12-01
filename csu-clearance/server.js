// CSU Student Clearance - zero-dependency Node.js server (Node 18+)
// Accounts are saved in data/accounts.json. The student list is data/students.json.
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 3000;
const ACC = path.join(__dirname, "data", "accounts.json");
const STU = path.join(__dirname, "data", "students.json");
const PUB = path.join(__dirname, "public");
const OFF = [["Library","Return borrowed books"],["Registrar","Submit grades and records"],["Accounting","Settle tuition and fees"],["Guidance Office","Exit interview"],["Student Affairs","Organization clearance"],["Laboratory","Return equipment"],["Dean's Office","College requirements"],["Property Office","Return university property"]];
const BLK = { "Library":["Unreturned book (overdue)",150,8], "Laboratory":["Damaged equipment",300,12], "Property Office":["Missing university property",200,10] };
const MIME = { ".html":"text/html", ".png":"image/png", ".webmanifest":"application/manifest+json", ".js":"text/javascript", ".css":"text/css" };
const sessions = new Map(), fails = new Map();

const read = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return {}; } };
const write = (f, d) => { fs.writeFileSync(f + ".tmp", JSON.stringify(d, null, 2)); fs.renameSync(f + ".tmp", f); };
const stamp = () => new Date().toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
const normId = s => String(s || "").trim().toUpperCase();
const hashPw = (p, salt = crypto.randomBytes(16).toString("hex")) => salt + ":" + crypto.scryptSync(p, salt, 64).toString("hex");
const checkPw = (p, stored) => { const [s, h] = stored.split(":"); const a = Buffer.from(h, "hex"), b = crypto.scryptSync(p, s, 64); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const seed = list => OFF.map((o, i) => { const s = list[i] || "wait", b = BLK[o[0]]; return { name:o[0], req:o[1], status:s, reason:s==="blk"&&b?b[0]:"", fee:b?b[1]:0, hrs:b?b[2]:0, method:null, done:0, slip:null, wlog:[] }; });
const pub = (a, s) => ({ id:a.id, name:s.name, course:s.course, clr:a.clr, hist:a.hist, logs:a.logs });

function send(res, code, obj) { res.writeHead(code, { "Content-Type":"application/json" }); res.end(JSON.stringify(obj)); }
function body(req) { return new Promise(r => { let d = ""; req.on("data", c => { d += c; if (d.length > 2e5) req.destroy(); }); req.on("end", () => { try { r(JSON.parse(d || "{}")); } catch { r({}); } }); }); }
function auth(req) { const t = (req.headers.authorization || "").replace("Bearer ", ""); return sessions.get(t) ? { t, id: sessions.get(t) } : null; }

async function api(req, res, url) {
  const students = read(STU), accounts = read(ACC), b = req.method === "GET" ? {} : await body(req);
  if (url === "/api/activate" && req.method === "POST") {
    const id = normId(b.id), pw = String(b.password || "");
    if (!students[id]) return send(res, 404, { error: "This ID number is not in the student list. Check it and try again." });
    if (accounts[id]) return send(res, 409, { error: "This account is already active. Use the Log in tab." });
    if (pw.length < 6) return send(res, 400, { error: "Use a password with at least 6 characters." });
    accounts[id] = { id, pw: hashPw(pw), activated: stamp(), clr: seed(students[id].clearance || []), hist: [{ t: stamp(), x: "Account activated" }], logs: [] };
    write(ACC, accounts);
    return send(res, 200, { ok: true });
  }
  if (url === "/api/login" && req.method === "POST") {
    const id = normId(b.id), a = accounts[id], f = fails.get(id) || { n: 0, until: 0 };
    if (!a) return send(res, 404, { error: students[id] ? "This account is not active yet. Open the Activate account tab." : "ID number not found." });
    if (Date.now() < f.until) return send(res, 429, { error: "Too many wrong attempts. Try again in a few minutes." });
    const ok = checkPw(String(b.password || ""), a.pw);
    a.logs.unshift({ t: stamp(), d: b.device === "Mobile" ? "Mobile" : "Computer", r: ok }); a.logs = a.logs.slice(0, 20); write(ACC, accounts);
    if (!ok) { f.n++; if (f.n >= 5) { f.until = Date.now() + 300000; f.n = 0; } fails.set(id, f); return send(res, 401, { error: "Wrong password. Try again." }); }
    fails.delete(id);
    const token = crypto.randomBytes(24).toString("hex"); sessions.set(token, id);
    return send(res, 200, { token, user: pub(a, students[id]) });
  }
  const s = auth(req);
  if (!s) return send(res, 401, { error: "Please log in again." });
  const a = accounts[s.id];
  if (url === "/api/me" && req.method === "GET") return send(res, 200, pub(a, students[s.id]));
  if (url === "/api/me" && req.method === "PUT") {
    if (Array.isArray(b.clr) && b.clr.length === OFF.length) a.clr = b.clr;
    if (Array.isArray(b.hist)) a.hist = b.hist.slice(0, 300);
    write(ACC, accounts); return send(res, 200, { ok: true });
  }
  if (url === "/api/logout") { sessions.delete(s.t); return send(res, 200, { ok: true }); }
  send(res, 404, { error: "Not found" });
}

http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  if (url.startsWith("/api/")) return api(req, res, url).catch(() => send(res, 500, { error: "Server error" }));
  const file = path.join(PUB, url === "/" ? "index.html" : path.normalize(url));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" }); res.end(d);
  });
}).listen(PORT, "0.0.0.0", () => console.log("CSU Clearance running on http://localhost:" + PORT));
