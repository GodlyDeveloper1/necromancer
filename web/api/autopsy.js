import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);

// ../packages/core/src/grimoire/rules.ts
var MAX_EVIDENCE_CHARS = 160;
function ensureFlags(re) {
  let flags = re.flags;
  if (!flags.includes("g")) flags += "g";
  if (!flags.includes("m")) flags += "m";
  return new RegExp(re.source, flags);
}
function lineOfIndex(content, index) {
  let line = 1;
  for (let i2 = 0; i2 < index && i2 < content.length; i2++) {
    if (content.charCodeAt(i2) === 10) line++;
  }
  return line;
}
function lineEvidence(content, line) {
  const text = content.split("\n")[line - 1] ?? "";
  return text.trim().slice(0, MAX_EVIDENCE_CHARS);
}
function lineMatcher(re) {
  const regex = ensureFlags(re);
  return (content) => {
    const results = [];
    const seenLines = /* @__PURE__ */ new Set();
    for (const match of content.matchAll(regex)) {
      if (match[0].length === 0) continue;
      const line = lineOfIndex(content, match.index ?? 0);
      if (seenLines.has(line)) continue;
      seenLines.add(line);
      results.push({ line, evidence: lineEvidence(content, line) });
    }
    return results;
  };
}
var SOURCE_FILES = /\.(?:js|mjs|cjs|ts|tsx)$/;
var MARKUP_FILES = /\.(?:html|htm)$/;
var SOURCE_OR_MARKUP = /\.(?:js|mjs|cjs|ts|tsx|html|htm)$/;
var SOURCE_OR_MANIFEST = /\.(?:js|mjs|cjs|ts|tsx|json|html|htm)$/;
var PACKAGE_JSON = /(?:^|\/)package\.json$/;
var ROOT_BOWER_JSON = /^bower\.json$/;
var NPM_OR_BOWER_MANIFEST = /(?:^|\/)(?:package|bower)\.json$/;
var MANIFESTS = /(?:^|\/)(?:package\.json|bower\.json|component\.json|simpleweather\.jquery\.json)$/;
var MANIFESTS_OR_CONFIG_RB = /(?:^|\/)(?:package\.json|bower\.json|component\.json|simpleweather\.jquery\.json)$|^config\.rb$/;
var MANIFESTS_OR_SOURCE_OR_MARKUP = /(?:^|\/)(?:package\.json|bower\.json|component\.json|simpleweather\.jquery\.json)$|\.(?:js|mjs|cjs|ts|tsx|html|htm)$/;
function majorOf(version) {
  const m = version.match(/^v?(?:>=|\^|~)?\s*(\d+)/);
  return m ? Number.parseInt(m[1], 10) : null;
}
function permitsLegacyJquery(version) {
  const trimmed = version.trim();
  if (trimmed === "" || trimmed === "*" || trimmed === "latest") return false;
  const m = trimmed.match(/^(>=|~|\^)?\s*v?(\d+)/);
  if (!m) return false;
  const major = Number.parseInt(m[2], 10);
  if (m[1] === ">=") return major < 3;
  return major === 1 || major === 2;
}
var grimoireRules = [
  {
    id: "dead-host:yql",
    severity: "fatal",
    title: "Yahoo YQL API is retired",
    cure: "Open-Meteo (api.open-meteo.com) or the API's modern equivalent",
    diedOn: "2019-01-03",
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/query\.yahooapis\.com/)(content)
  },
  {
    id: "dead-host:yimg-weather",
    severity: "fatal",
    title: "Yahoo weather icon CDN is gone",
    cure: "Self-hosted SVG icon set",
    diedOn: "2019-01-03",
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/s\.yimg\.com\/zz\/combo|s\.yimg\.com\/os\/mit\/media/)(content)
  },
  {
    id: "dead-host:google-feed",
    severity: "fatal",
    title: "Google Feed API is shut down",
    cure: "Server-side RSS fetch / rss2json",
    diedOn: "2016-12-15",
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/ajax\.googleapis\.com\/ajax\/services\/feed/)(content)
  },
  {
    id: "dead-host:twitter-v1",
    severity: "fatal",
    title: "Twitter API v1 endpoints are gone",
    cure: "Remove or proxy via official API",
    diedOn: "2013-06-11",
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/api\.twitter\.com\/1(?:\.\d+)?\/|search\.twitter\.com/)(content)
  },
  {
    id: "dead-host:parse",
    severity: "fatal",
    title: "Parse.com hosted backend shut down",
    cure: "Self-hosted Parse Server / Supabase",
    diedOn: "2017-01-30",
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/api\.parse\.com|Parse\.initialize\(/)(content)
  },
  {
    id: "dead-host:freebase",
    severity: "fatal",
    title: "Google Freebase API shut down",
    cure: "Wikidata",
    diedOn: "2016-05-02",
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/googleapis\.com\/freebase/)(content)
  },
  {
    id: "dead-host:gmaps-v2",
    severity: "fatal",
    title: "Google Maps JavaScript API v2 removed",
    cure: "Maps JS API v3 / Leaflet",
    diedOn: "2013-11-19",
    appliesTo: SOURCE_OR_MANIFEST,
    match: (content) => lineMatcher(/maps\.google\.com\/maps\?file=api&v=2/)(content)
  },
  {
    id: "runtime:flash",
    severity: "fatal",
    title: "Adobe Flash Player end-of-life",
    cure: "HTML5 canvas/video",
    diedOn: "2020-12-31",
    appliesTo: SOURCE_OR_MARKUP,
    match: (content) => lineMatcher(
      /swfobject|application\/x-shockwave-flash|(['"])[^'"\n]*\.swf[^'"\n]*\1/i
    )(content)
  },
  {
    id: "build:gulp3-array-deps",
    severity: "fatal",
    title: "Gulp 3 array task dependencies (rejected by Gulp 4+)",
    cure: "Vite / npm scripts or gulp.series",
    appliesTo: SOURCE_FILES,
    match: (content) => lineMatcher(/gulp\.task\(\s*(['"])[^'"]*\1\s*,\s*\[/)(content)
  },
  {
    id: "build:node-sass",
    severity: "fatal",
    title: "node-sass dependency (deprecated, fails on modern Node)",
    cure: "sass (Dart Sass)",
    appliesTo: PACKAGE_JSON,
    match: (content) => lineMatcher(/"node-sass"\s*:/)(content)
  },
  {
    id: "build:compass",
    severity: "fatal",
    title: "Compass (Ruby Sass) build chain is dead",
    cure: "Dart Sass",
    appliesTo: MANIFESTS_OR_CONFIG_RB,
    match: (content, path) => {
      const base = path.split("/").pop() ?? path;
      if (base === "config.rb") return lineMatcher(/compass/i)(content);
      return lineMatcher(/grunt-contrib-compass/)(content);
    }
  },
  {
    id: "build:bower",
    severity: "grave",
    title: "Bower package manager is abandoned",
    cure: "npm",
    appliesTo: ROOT_BOWER_JSON,
    // Presence rule: ONE finding per file, at the first `"key":` line.
    match: (content) => {
      const m = content.match(/"[^"\n]+"\s*:/);
      if (!m || m.index === void 0) return [];
      const line = lineOfIndex(content, m.index);
      return [{ line, evidence: lineEvidence(content, line) }];
    }
  },
  {
    id: "insecure:http-script",
    severity: "grave",
    title: "Insecure http:// script and style includes",
    cure: "HTTPS / npm package",
    appliesTo: MARKUP_FILES,
    match: (content) => lineMatcher(/<(?:script|link)\b[^>]*?\s(?:src|href)\s*=\s*"http:\/\//i)(content)
  },
  {
    id: "net:jsonp",
    severity: "grave",
    title: "JSONP pattern (callback=?)",
    cure: "fetch + CORS",
    appliesTo: SOURCE_FILES,
    match: (content) => lineMatcher(/callback=\?/)(content)
  },
  {
    id: "deps:latest-pin",
    severity: "grave",
    title: '"latest" dependency pin',
    cure: "pinned semver",
    appliesTo: NPM_OR_BOWER_MANIFEST,
    match: (content) => lineMatcher(/:\s*"latest"/)(content)
  },
  {
    id: "deps:old-node-engine",
    severity: "grave",
    title: "engines.node below Node 12",
    cure: ">=20",
    appliesTo: MANIFESTS,
    match: (content) => {
      const results = [];
      for (const engines of content.matchAll(/"engines"\s*:\s*\{/g)) {
        const bodyStart = (engines.index ?? 0) + engines[0].length;
        const bodyEnd = content.indexOf("}", bodyStart);
        if (bodyEnd === -1) continue;
        const body = content.slice(bodyStart, bodyEnd);
        for (const node of body.matchAll(/"node"\s*:\s*"([^"]*)"/g)) {
          const major = majorOf(node[1]);
          if (major === null || major >= 12) continue;
          const line = lineOfIndex(content, bodyStart + (node.index ?? 0));
          results.push({ line, evidence: lineEvidence(content, line) });
        }
      }
      return results;
    }
  },
  {
    id: "deps:old-jquery",
    severity: "haunting",
    title: "jQuery 1.x/2.x in use",
    cure: "jQuery 3.7 or vanilla",
    appliesTo: MANIFESTS_OR_SOURCE_OR_MARKUP,
    match: (content) => {
      const results = [];
      const seen = /* @__PURE__ */ new Set();
      const push = (line) => {
        if (seen.has(line)) return;
        seen.add(line);
        results.push({ line, evidence: lineEvidence(content, line) });
      };
      for (const m of content.matchAll(/\/jquery\/([12])(?:\.\d+)+\//g)) {
        push(lineOfIndex(content, m.index ?? 0));
      }
      for (const m of content.matchAll(/"jquery"\s*:\s*"([^"]*)"/g)) {
        if (!permitsLegacyJquery(m[1])) continue;
        push(lineOfIndex(content, m.index ?? 0));
      }
      return results;
    }
  },
  {
    id: "web:appcache",
    severity: "haunting",
    title: "AppCache manifest attribute",
    cure: "Service worker",
    appliesTo: MARKUP_FILES,
    match: (content) => lineMatcher(/<html\b[^>]*?\smanifest\s*=\s*["']/i)(content)
  },
  {
    id: "web:document-write",
    severity: "haunting",
    title: "document.write usage",
    cure: "DOM APIs",
    appliesTo: SOURCE_FILES,
    match: (content) => lineMatcher(/document\.write\s*\(/)(content)
  }
];

// ../packages/core/src/repo/fromDisk.ts
import { execFile } from "child_process";
import { open } from "fs/promises";
import { readdir, readFile, stat } from "fs/promises";
import { basename, join } from "path";
import { promisify } from "util";
var execFileAsync = promisify(execFile);
var SIZE_CAP_BYTES = 300 * 1024;
var BINARY_SNIFF_BYTES = 8 * 1024;

// ../node_modules/tar/dist/esm/server/index.min.js
import * as Ds from "fs";
import * as Ms from "fs/promises";
import { resolve as _s } from "path";
import { constants as Ls } from "buffer";
import * as Us from "zlib";
var Pi = Object.defineProperty;
var Fi = (i2, e) => {
  for (var t in e) Pi(i2, t, { get: e[t], enumerable: true });
};
var E = (i2) => ArrayBuffer.isView(i2) && i2[Symbol.toStringTag] === "Uint8Array";
var nt = (i2) => Object.prototype.toString.call(i2) === "[object ArrayBuffer]";
var U = (i2) => typeof i2?.size == "number" && typeof i2.stream == "function";
var Le = (i2) => typeof i2?.getReader == "function";
var Li = new TextDecoder("utf-8", { ignoreBOM: true });
var Ui = new TextEncoder();
var A = (i2) => {
  let e = i2.length;
  for (let t = 0; t < i2.length; t++) {
    let s = i2.charCodeAt(t);
    s < 128 || (s < 2048 ? e += 1 : s >= 55296 && s <= 56319 && (i2.charCodeAt(t + 1) & 64512) === 56320 ? (e += 2, t++) : e += 2);
  }
  return e;
};
var z = (i2, e = 0, t = i2.length) => {
  let s = "";
  for (let n = e; n < t; n++) {
    let r = i2[n];
    if (r >= 128) return Li.decode(i2.subarray(e, t));
    s += String.fromCharCode(r);
  }
  return s;
};
var Ue = (i2, e, t, s) => {
  let { written: n } = Ui.encodeInto(i2, e.subarray(t, t + s));
  e.fill(0, t + n, t + s);
};
var rt = (i2, e, t) => {
  for (let s = 0; s < i2.length; s++) e[t + s] = i2.charCodeAt(s);
};
var Rt = (i2, e) => {
  if (Number.isSafeInteger(i2)) i2 < 0 ? Di(i2, e) : Ci(i2, e);
  else throw Error("cannot encode number outside of javascript safe integer range");
  return e;
};
var Ci = (i2, e) => {
  e[0] = 128;
  for (var t = e.length; t > 1; t--) e[t - 1] = i2 & 255, i2 = Math.floor(i2 / 256);
};
var Di = (i2, e) => {
  e[0] = 255;
  var t = false;
  i2 = i2 * -1;
  for (var s = e.length; s > 1; s--) {
    var n = i2 & 255;
    i2 = Math.floor(i2 / 256), t ? e[s - 1] = Tt(n) : n === 0 ? e[s - 1] = 0 : (t = true, e[s - 1] = Nt(n));
  }
};
var At = (i2) => {
  let e = i2[0], t = e === 128 ? _i(i2.subarray(1, i2.length)) : e === 255 ? Mi(i2) : null;
  if (t === null) throw Error("invalid base256 encoding");
  if (!Number.isSafeInteger(t)) throw Error("parsed number outside of javascript safe integer range");
  return t;
};
var Mi = (i2) => {
  for (var e = i2.length, t = 0, s = false, n = e - 1; n > -1; n--) {
    var r = Number(i2[n]), o;
    s ? o = Tt(r) : r === 0 ? o = r : (s = true, o = Nt(r)), o !== 0 && (t -= o * Math.pow(256, e - n - 1));
  }
  return t;
};
var _i = (i2) => {
  for (var e = i2.length, t = 0, s = e - 1; s > -1; s--) {
    var n = Number(i2[s]);
    n !== 0 && (t += n * Math.pow(256, e - s - 1));
  }
  return t;
};
var Tt = (i2) => (255 ^ i2) & 255;
var Nt = (i2) => (255 ^ i2) + 1 & 255;
var de = (i2) => {
  let e = i2.charCodeAt(0) === 47, t = [];
  for (let r of i2.split("/")) r === "" || r === "." || (r !== ".." ? t.push(r) : t.length && t[t.length - 1] !== ".." ? t.pop() : e || t.push(r));
  let s = t.length && i2.charCodeAt(i2.length - 1) === 47, n = t.join("/") + (s ? "/" : "");
  return e ? "/" + n : n || (i2.endsWith("/") ? "./" : ".");
};
var se = (...i2) => de(i2.filter((e) => e).join("/"));
var D = (i2) => {
  let e = i2.length;
  for (; e > 1 && i2.charCodeAt(e - 1) === 47; ) e--;
  let t = i2.lastIndexOf("/", e - 1);
  return t === -1 ? "." : t === 0 ? "/" : t === 1 && i2.charCodeAt(0) === 47 ? "//" : i2.slice(0, t);
};
var fe = (i2) => {
  let e = i2.length;
  for (; e > 0 && i2.charCodeAt(e - 1) === 47; ) e--;
  return i2.slice(i2.lastIndexOf("/", e - 1) + 1, e);
};
var ot = {};
Fi(ot, { code: () => Ce, isCode: () => ue, isName: () => Bi, name: () => me, normalFsTypes: () => Hi });
var ue = (i2) => me.has(i2);
var Bi = (i2) => Ce.has(i2);
var Hi = /* @__PURE__ */ new Set(["0", "", "1", "2", "3", "4", "5", "6", "7", "D"]);
var me = /* @__PURE__ */ new Map([["0", "File"], ["", "OldFile"], ["1", "Link"], ["2", "SymbolicLink"], ["3", "CharacterDevice"], ["4", "BlockDevice"], ["5", "Directory"], ["6", "FIFO"], ["7", "ContiguousFile"], ["g", "GlobalExtendedHeader"], ["x", "ExtendedHeader"], ["A", "SolarisACL"], ["D", "GNUDumpDir"], ["I", "Inode"], ["K", "NextFileHasLongLinkpath"], ["L", "NextFileHasLongPath"], ["M", "ContinuationFile"], ["N", "OldGnuLongPath"], ["S", "SparseFile"], ["V", "TapeVolumeHeader"], ["X", "OldExtendedHeader"]]);
var Ce = new Map(Array.from(me).map((i2) => [i2[1], i2[0]]));
var $i = (i2) => i2 === void 0 || i2 < 0 ? void 0 : i2;
var R = class {
  cksumValid = false;
  needPax = false;
  nullBlock = false;
  block;
  path;
  mode;
  uid;
  gid;
  size;
  cksum;
  #e = "Unsupported";
  linkpath;
  uname;
  gname;
  devmaj = 0;
  devmin = 0;
  atime;
  ctime;
  mtime;
  charset;
  comment;
  constructor(e, t = 0, s, n) {
    E(e) ? this.decode(e, t || 0, s, n) : e && this.#t(e);
  }
  decode(e, t, s, n) {
    if (t || (t = 0), !e || !(e.length >= t + 512)) throw new Error("need 512 bytes for header");
    let r = O(e, t + 156, 1), o = /^[xgXLK]$/.test(r), a = o ? void 0 : s, c = o ? void 0 : n;
    if (this.path = a?.path ?? O(e, t, 100), this.mode = a?.mode ?? c?.mode ?? I(e, t + 100, 8), this.uid = a?.uid ?? c?.uid ?? I(e, t + 108, 8), this.gid = a?.gid ?? c?.gid ?? I(e, t + 116, 8), this.size = $i(a?.size ?? Yi(e, t + 124)), this.mtime = a?.mtime ?? c?.mtime ?? at(e, t + 136, 12), this.cksum = I(e, t + 148, 12), c && this.#t(c, true), a && this.#t(a), ue(r) && (this.#e = r || "0"), this.#e === "5" && (this.size = 0), this.#e === "0" && this.path.slice(-1) === "/" && (this.#e = "5"), this.linkpath = O(e, t + 157, 100), z(e, t + 257, t + 263) === "ustar\0") if (this.uname = a?.uname ?? c?.uname ?? O(e, t + 265, 32), this.gname = a?.gname ?? c?.gname ?? O(e, t + 297, 32), this.devmaj = a?.devmaj ?? c?.devmaj ?? I(e, t + 329, 8) ?? 0, this.devmin = a?.devmin ?? c?.devmin ?? I(e, t + 337, 8) ?? 0, e[t + 475] !== 0) {
      let l = O(e, t + 345, 155);
      this.path = l + "/" + this.path;
    } else {
      let l = O(e, t + 345, 130);
      l && (this.path = l + "/" + this.path), this.atime = s?.atime ?? n?.atime ?? at(e, t + 476, 12), this.ctime = s?.ctime ?? n?.ctime ?? at(e, t + 488, 12);
    }
    let h = 256;
    for (let l = t; l < t + 148; l++) h += e[l];
    for (let l = t + 156; l < t + 512; l++) h += e[l];
    this.cksumValid = h === this.cksum, this.cksum === void 0 && h === 256 && (this.nullBlock = true);
  }
  #t(e, t = false) {
    Object.assign(this, Object.fromEntries(Object.entries(e).filter(([s, n]) => !(n == null || s === "size" && (t || Number(n) < 0) || s === "path" && t || s === "linkpath" && t || s === "global"))));
  }
  encode(e, t = 0) {
    if (e || (e = this.block = new Uint8Array(512)), this.#e === "Unsupported" && (this.#e = "0"), !(e.length >= t + 512)) throw new Error("need 512 bytes for header");
    let s = this.ctime || this.atime ? 130 : 155, n = Wi(this.path || "", s), r = n[0], o = n[1];
    this.needPax = !!n[2], this.needPax = G(e, t, 100, r) || this.needPax, this.needPax = _(e, t + 100, 8, this.mode) || this.needPax, this.needPax = _(e, t + 108, 8, this.uid) || this.needPax, this.needPax = _(e, t + 116, 8, this.gid) || this.needPax, this.needPax = _(e, t + 124, 12, this.size) || this.needPax, this.needPax = ct(e, t + 136, 12, this.mtime) || this.needPax, e[t + 156] = Number(this.#e.codePointAt(0)), this.needPax = G(e, t + 157, 100, this.linkpath) || this.needPax, rt("ustar\x0000", e, t + 257), this.needPax = G(e, t + 265, 32, this.uname) || this.needPax, this.needPax = G(e, t + 297, 32, this.gname) || this.needPax, this.needPax = _(e, t + 329, 8, this.devmaj) || this.needPax, this.needPax = _(e, t + 337, 8, this.devmin) || this.needPax, this.needPax = G(e, t + 345, s, o) || this.needPax, e[t + 475] !== 0 ? this.needPax = G(e, t + 345, 155, o) || this.needPax : (this.needPax = G(e, t + 345, 130, o) || this.needPax, this.needPax = ct(e, t + 476, 12, this.atime) || this.needPax, this.needPax = ct(e, t + 488, 12, this.ctime) || this.needPax);
    let a = 256;
    for (let c = t; c < t + 148; c++) a += e[c];
    for (let c = t + 156; c < t + 512; c++) a += e[c];
    return this.cksum = a, _(e, t + 148, 8, this.cksum), this.cksumValid = true, this.needPax;
  }
  get type() {
    return this.#e === "Unsupported" ? this.#e : me.get(this.#e);
  }
  get typeKey() {
    return this.#e;
  }
  set type(e) {
    let t = String(Ce.get(e));
    if (ue(t) || t === "Unsupported") this.#e = t;
    else if (ue(e)) this.#e = e;
    else throw new TypeError("invalid entry type: " + e);
  }
};
var Wi = (i2, e) => {
  let s = i2, n = "", r, o = i2.charAt(0) === "/" ? "/" : ".";
  if (A(s) < 100) r = [s, n, false];
  else {
    n = D(s), s = fe(s);
    do
      A(s) <= 100 && A(n) <= e ? r = [s, n, false] : A(s) > 100 && A(n) <= e ? r = [s.slice(0, 99), n, true] : (s = se(fe(n), s), n = D(n));
    while (n !== o && r === void 0);
    r || (r = [i2.slice(0, 99), "", true]);
  }
  return r;
};
var O = (i2, e, t) => {
  let s = e, n = Math.min(e + t, i2.length);
  for (; s < n && i2[s] !== 0; ) s++;
  return z(i2, e, s);
};
var at = (i2, e, t) => ji(I(i2, e, t));
var ji = (i2) => i2 === void 0 ? void 0 : new Date(i2 * 1e3);
var I = (i2, e, t) => Number(i2[e]) & 128 ? Gi(i2.subarray(e, e + t)) : Vi(i2, e, t);
var Gi = (i2) => {
  try {
    return At(i2);
  } catch {
    return;
  }
};
var Yi = (i2, e) => {
  if (Number(i2[e]) & 128) return I(i2, e, 12);
  let t = O(i2, e, 12);
  return /^ *[0-7]* *$/.test(t) && i2.subarray(e + t.length, e + 12).every((s) => s === 0) ? parseInt(t, 8) || 0 : void 0;
};
var qi = (i2) => isNaN(i2) ? void 0 : i2;
var Vi = (i2, e, t) => qi(parseInt(O(i2, e, t).trim(), 8));
var Xi = { 12: 8589934591, 8: 2097151 };
var _ = (i2, e, t, s) => s === void 0 ? false : s > Xi[t] || s < 0 ? (Rt(s, i2.subarray(e, e + t)), true) : (Ki(i2, e, t, s), false);
var Ki = (i2, e, t, s) => rt(Zi(s, t), i2, e);
var Zi = (i2, e) => Ji(Math.floor(i2).toString(8), e);
var Ji = (i2, e) => (i2.length === e - 1 ? i2 : "0".repeat(e - i2.length - 2) + i2 + " ") + "\0";
var ct = (i2, e, t, s) => s === void 0 ? false : _(i2, e, t, s.getTime() / 1e3);
var G = (i2, e, t, s) => s === void 0 ? false : (Ue(s, i2, e, t), s.length !== A(s) || s.length > t);
var zt = /^\d+$/;
var Y = class i {
  atime;
  mtime;
  ctime;
  charset;
  comment;
  gid;
  uid;
  gname;
  uname;
  linkpath;
  dev;
  ino;
  nlink;
  path;
  size;
  mode;
  global;
  constructor(e, t = false) {
    this.atime = e.atime, this.charset = e.charset, this.comment = e.comment, this.ctime = e.ctime, this.dev = e.dev, this.gid = e.gid, this.global = t, this.gname = e.gname, this.ino = e.ino, this.linkpath = e.linkpath, this.mtime = e.mtime, this.nlink = e.nlink, this.path = e.path, this.size = e.size, this.uid = e.uid, this.uname = e.uname;
  }
  encode() {
    let e = this.encodeBody();
    if (e === "") return new Uint8Array(0);
    let t = A(e), s = 512 * Math.ceil(1 + t / 512), n = new Uint8Array(s);
    return new R({ path: ("PaxHeader/" + fe(this.path ?? "")).slice(0, 99), mode: this.mode || 420, uid: this.uid, gid: this.gid, size: t, mtime: this.mtime, type: this.global ? "GlobalExtendedHeader" : "ExtendedHeader", linkpath: "", uname: this.uname || "", gname: this.gname || "", devmaj: 0, devmin: 0, atime: this.atime, ctime: this.ctime }).encode(n), Ue(e, n, 512, t), n;
  }
  encodeBody() {
    return this.encodeField("path") + this.encodeField("ctime") + this.encodeField("atime") + this.encodeField("dev") + this.encodeField("ino") + this.encodeField("nlink") + this.encodeField("charset") + this.encodeField("comment") + this.encodeField("gid") + this.encodeField("gname") + this.encodeField("linkpath") + this.encodeField("mtime") + this.encodeField("size") + this.encodeField("uid") + this.encodeField("uname");
  }
  encodeField(e) {
    if (this[e] === void 0) return "";
    let t = this[e], s = typeof t == "object" ? t.getTime() / 1e3 : t, n = " " + (e === "dev" || e === "ino" || e === "nlink" ? "SCHILY." : "") + e + "=" + s + `
`, r = A(n), o = Math.floor(Math.log(r) / Math.log(10)) + 1;
    return r + o >= Math.pow(10, o) && (o += 1), o + r + n;
  }
  static parse(e, t, s = false) {
    return i.parseBytes(new TextEncoder().encode(e), t, s);
  }
  static parseBytes(e, t, s = false) {
    return new i(Qi(es(e), t), s);
  }
};
var Qi = (i2, e) => e ? Object.assign({}, e, i2) : i2;
var es = (i2) => {
  let e = /* @__PURE__ */ Object.create(null), t = 0;
  for (; t < i2.length && i2[t] !== 0; ) {
    let s = t;
    for (; s < i2.length && i2[s] >= 48 && i2[s] <= 57; ) s++;
    let n = t + Number(z(i2, t, s));
    if (s === t || i2[s] !== 32 || n <= s + 1 || n > i2.length || i2[n - 1] !== 10) throw new Error("invalid PAX record");
    ts(e, z(i2, s + 1, n - 1)), t = n;
  }
  return e;
};
var ts = (i2, e) => {
  let t = e.split("=");
  if (t.length === 1) throw new Error("invalid PAX record");
  let s = t.shift();
  if (!s) return i2;
  let n = s.replace(/^SCHILY\.(dev|ino|nlink)/, "$1"), r = t.join("="), o = r.indexOf("\0"), a = o === -1 ? r : r.slice(0, o);
  switch (n) {
    case "path":
    case "linkpath":
    case "type":
    case "charset":
    case "comment":
    case "gname":
    case "uname":
      i2[n] = a;
      break;
    case "ctime":
    case "atime":
    case "mtime":
      let c = new Date(Number(a) * 1e3);
      isNaN(c.getTime()) || (i2[n] = c);
      break;
    case "size":
      if (!zt.test(r) || !Number.isSafeInteger(+r)) throw new Error("invalid PAX size");
      i2[n] = +r;
      break;
    case "gid":
    case "uid":
    case "dev":
    case "ino":
    case "nlink":
    case "mode":
      if (!zt.test(a.trim())) break;
      let h = +a;
      if (!Number.isSafeInteger(h)) break;
      i2[n] = h;
      break;
  }
  return i2;
};
var T = { name: "gzip", headLength: 2, detect: (i2) => i2[0] === 31 && i2[1] === 139, decompress: () => new DecompressionStream("gzip"), compress: (i2) => {
  let e = new CompressionStream("gzip");
  if (!i2?.portable) return e;
  let t = 0;
  return { writable: e.writable, readable: e.readable.pipeThrough(new TransformStream({ transform: (s, n) => {
    t <= 9 && t + s.length > 9 && (s[9 - t] = 255), t += s.length, n.enqueue(s);
  } })) };
} };
var Ot = { C: "cwd", f: "file", z: "gzip", P: "preservePaths", U: "unlink", "strip-components": "strip", stripComponents: "strip", "keep-newer": "newer", keepNewer: "newer", "keep-newer-files": "newer", keepNewerFiles: "newer", k: "keep", "keep-existing": "keep", keepExisting: "keep", m: "noMtime", "no-mtime": "noMtime", p: "preserveOwner", L: "follow", h: "follow", onentry: "onEntry", onReadEntry: "onEntry" };
var y = (i2) => {
  let e = Object.assign(/* @__PURE__ */ Object.create(null), i2);
  for (let [t, s] of Object.entries(Ot)) e[t] !== void 0 && (e[s] ??= e[t]), delete e[t];
  return e.noChmod === false && (e.chmod ??= true), delete e.noChmod, e;
};
var P = (i2) => {
  if (i2.length === 1) return i2[0].slice();
  let e = 0;
  for (let n of i2) e += n.length;
  let t = new Uint8Array(e), s = 0;
  for (let n of i2) t.set(n, s), s += n.length;
  return t;
};
var x = (i2, e) => Object.assign(/* @__PURE__ */ Object.create(null), i2, e);
var is = /* @__PURE__ */ new Set(["File", "OldFile", "Link", "SymbolicLink", "CharacterDevice", "BlockDevice", "Directory", "FIFO", "ContiguousFile", "GNUDumpDir"]);
var De = (i2) => i2.replaceAll("\\", "/");
var V = class {
  header;
  extended;
  globalExtended;
  type;
  path;
  mode;
  uid;
  gid;
  uname;
  gname;
  size;
  mtime;
  atime;
  ctime;
  linkpath;
  devmaj;
  devmin;
  dev;
  ino;
  nlink;
  absolute;
  ignore;
  invalid = false;
  unsupported = false;
  constructor(e, t, s, n = false) {
    if (!e.path) throw new Error("no path provided for tar.ReadEntry");
    this.header = e, this.extended = t, this.globalExtended = s, this.type = e.type, this.ignore = !is.has(this.type), this.path = n ? De(e.path) : e.path, this.mode = e.mode && e.mode & 4095, this.uid = e.uid, this.gid = e.gid, this.uname = e.uname, this.gname = e.gname, this.size = e.size ?? 0, this.mtime = e.mtime, this.atime = e.atime, this.ctime = e.ctime;
    let r = this.type === "Link" || this.type === "SymbolicLink";
    this.linkpath = r && e.linkpath ? n ? De(e.linkpath) : e.linkpath : void 0, this.devmaj = e.devmaj, this.devmin = e.devmin, s && this.#e(s), t && (this.#e(t), t.path != null && (this.path = n ? De(t.path) : t.path), r && t.linkpath != null && (this.linkpath = n ? De(t.linkpath) : t.linkpath));
  }
  #e(e) {
    e.uid != null && (this.uid = e.uid), e.gid != null && (this.gid = e.gid), e.uname != null && (this.uname = e.uname), e.gname != null && (this.gname = e.gname), e.mtime != null && (this.mtime = e.mtime), e.atime != null && (this.atime = e.atime), e.ctime != null && (this.ctime = e.ctime), e.dev != null && (this.dev = e.dev), e.ino != null && (this.ino = e.ino), e.nlink != null && (this.nlink = e.nlink);
  }
};
var Pt = new TextDecoder();
var Ft = (i2) => {
  let e = "";
  for (let t of i2) e += Pt.decode(t, { stream: true });
  return e + Pt.decode();
};
var Lt = () => new TypeError("Body has already been consumed");
var we = class extends V {
  #e;
  #t = false;
  #i;
  constructor(e, t, s, n, r) {
    super(e, t, s, n), this.#e = r;
  }
  get bodyUsed() {
    return this.#t;
  }
  get body() {
    if (this.#i) return this.#i;
    let e = false;
    return this.#i = new ReadableStream({ pull: async (t) => {
      e || (this.#s(), e = true);
      let [s] = await this.#n(1);
      s ? t.enqueue(s) : t.close();
    } }, { highWaterMark: 0 });
  }
  #s() {
    if (this.#t) throw Lt();
    this.#t = true;
  }
  #r(e, t = 1 / 0) {
    let s = this.#e;
    for (; s && e.length < t; ) {
      let n = s.readBody(this);
      if (n === null) break;
      if (n === void 0) return false;
      e.push(n);
    }
    return true;
  }
  async #n(e) {
    let t = [];
    for (; !this.#r(t, e); ) await this.#e?.fill();
    return t;
  }
  async bytes() {
    this.#s();
    let e = [];
    for (; !this.#r(e); ) await this.#e?.fill();
    return P(e);
  }
  async arrayBuffer() {
    return (await this.bytes()).buffer;
  }
  async text() {
    return this.#s(), Ft(await this.#n());
  }
  async blob() {
    return this.#s(), new Blob(await this.#n());
  }
};
var Ut = (i2, e, t, s) => (i2.file && (s.file = i2.file), s.code = typeof t == "object" && t.code || e, s.tarCode = e, s);
var ge = (i2, e, t, s = {}) => Object.assign(typeof t == "object" ? t : new Error(`${e}: ${t}`), Ut(i2, e, t, s));
var k = (i2, e, t, s = {}) => {
  let n = Object.hasOwn(s, "recoverable") && s.recoverable === false;
  if (i2.strict || n) throw ge(i2, e, t, s);
  Ut(i2, e, t, s), typeof t == "object" && (s = Object.assign(t, s), t = t.message), i2.onwarn?.(e, t, s);
};
var Ct = 0;
var X = 1;
var Me = 2;
var _e = 3;
var Dt = 4;
var ht = { type: "entryEnd" };
var ss = { type: "end" };
var ns = /* @__PURE__ */ new Set(["ExtendedHeader", "OldExtendedHeader", "GlobalExtendedHeader", "NextFileHasLongPath", "NextFileHasLongLinkpath"]);
var rs = /* @__PURE__ */ new Set(["Link", "SymbolicLink", "CharacterDevice", "BlockDevice", "FIFO", "TapeVolumeHeader"]);
var Mt = (i2) => {
  let e = i2.indexOf(0);
  return z(i2, 0, e === -1 ? i2.length : e);
};
var B = class {
  maxMetaEntrySize;
  position = 0;
  offset = 0;
  #e;
  #t;
  #i;
  #s = [];
  #r;
  #n = 0;
  #a;
  #o = 0;
  #c = Ct;
  #h;
  #f;
  #y;
  #x = 0;
  #p = 0;
  #l = 0;
  #u;
  #w;
  #k;
  #E;
  #S = false;
  #g;
  #b = false;
  #m = false;
  #v = 0;
  constructor(e = {}, t) {
    e = this.#e = x(e), this.maxMetaEntrySize = e.maxMetaEntrySize || 1024 * 1024, this.#t = e.filter;
    let s = e.platform === "win32";
    this.#i = t ?? ((n, r, o) => new V(n, r, o, s));
  }
  warn(e, t, s) {
    k(this.#e, e, t, s);
  }
  push(e) {
    this.#S || this.#s.push(e);
  }
  end() {
    this.#S = true;
  }
  get bodyRemain() {
    let e = this.#r, t = this.#c;
    return t !== Me && t !== _e || this.#s.length || e && this.#n < e.length ? 0 : this.#l;
  }
  skipBody() {
    this.#m = this.#c === Me, this.offset += this.#l, this.#p = this.#l = 0, this.#R();
  }
  next() {
    if (this.#m) return this.#m = false, ht;
    for (; ; ) {
      let e = this.#r, t = this.#n;
      if (!e || t === e.length) {
        if (e = this.#r = this.#s.shift(), t = this.#n = 0, !e) {
          if (!this.#S || this.#v === 2) return;
          let l = this.#N();
          if (l) return l;
        }
        continue;
      }
      let s = e.length - t, n = this.#c;
      if (n <= X) {
        let l;
        if (this.#o === 0 && s >= 512) this.#n = t + 512, l = this.#T(e, t);
        else {
          let d = this.#a ??= new Uint8Array(512), f = Math.min(512 - this.#o, s);
          if (d.set(e.subarray(t, t + f), this.#o), this.#n = t + f, this.#o += f, this.#o < 512) continue;
          this.#o = 0, l = this.#T(d, 0);
        }
        if (l) return l;
        continue;
      }
      let r = this.#l, o = s < r ? s : r, a = this.#p, c = o < a ? o : a;
      this.#n = t + o, this.offset += o, this.#l = r - o, this.#p = a - c;
      let h = o === r;
      if (n === Dt) {
        let l = this.#y;
        l.set(e.subarray(t, t + c), this.#x), this.#x += c, h && (this.#R(), this.#z(l));
        continue;
      }
      if (h && this.#R(), n !== _e) {
        if (c === 0) {
          if (h) return ht;
          continue;
        }
        return this.#m = h, { type: "body", data: c === e.length ? e : e.subarray(t, t + c) };
      }
    }
  }
  #R() {
    let e = this.#h;
    e && (this.position = this.offset, this.#h = void 0), !e?.invalid && !this.#b && (this.#g = true), this.#b = false, this.#c = X;
  }
  #N() {
    let e = this.#c;
    if (e > X) {
      let t = this.#h, s = (512 - this.#l % 512) % 512, n = this.#l + s;
      this.#h = void 0, this.#y = void 0, this.#c = X, !t?.invalid && !this.#b && (this.#g = true), this.#b = false, this.#m = e === Me, this.warn("TAR_BAD_ARCHIVE", `Truncated input (needed ${n} more bytes, only ${s} available)`, { entry: t, header: this.#f });
      return;
    }
    return this.#m ? (this.#m = false, ht) : (this.#v === 0 && (this.#v = 1, (e === Ct || this.#g === false) && this.warn("TAR_BAD_ARCHIVE", "Unrecognized archive format")), this.#v = 2, ss);
  }
  #T(e, t) {
    this.offset += 512, this.#g === void 0 && (this.#g = false);
    let s = this.#u, n = this.#w, r = this.#k;
    (n !== void 0 || r !== void 0) && (s = Object.assign(/* @__PURE__ */ Object.create(null), s), s.path ??= n, s.linkpath ??= r);
    let o = new R(e, t, s, this.#E);
    if (o.nullBlock) {
      this.#S = true, this.#r = void 0, this.#s.length = 0, this.#o = 0, this.#c = X;
      return;
    }
    let a = o.type, c = ns.has(a);
    if (!o.cksumValid) {
      this.#A(o, "checksum failure", false);
      return;
    }
    let h = z(e, t + 257, t + 265);
    e[t + 345] && h.startsWith("ustar") && h[5] !== "\0" && h !== "ustar  \0" && this.#d("prefix with an unknown ustar magic", o);
    let l = o.size;
    if (l === void 0 && this.#d("invalid size", o), (l && rs.has(a) || a === "Directory" && s?.size) && this.#d(`${a} entry with a body`, o), l && !c && a !== "GNUDumpDir" && o.path?.endsWith("/") && this.#d("entry with a body and a directory name", o), !o.path && !c) {
      this.#A(o, "path is required", true);
      return;
    }
    if ((a === "Link" || a === "SymbolicLink") && !(s?.linkpath ?? o.linkpath)) {
      this.#A(o, "linkpath required", true);
      return;
    }
    if (this.#f = o, this.#p = l, this.#l = 512 * Math.ceil(l / 512), l || (this.#g = true), c) {
      l > this.maxMetaEntrySize && this.#d(`${a} entry larger than maxMetaEntrySize`, o), (a === "NextFileHasLongPath" ? n !== void 0 : a === "NextFileHasLongLinkpath" ? r !== void 0 : a !== "GlobalExtendedHeader" && this.#u) && this.#d(`two ${a} entries for one entry`, o), this.#u && a.startsWith("NextFile") && this.#d(`${a} entry after a PAX header`, o), l > 0 && (this.#y = new Uint8Array(l), this.#x = 0, this.#c = Dt);
      return;
    }
    this.#u = this.#w = this.#k = void 0;
    let d = this.#i(o, s, this.#E);
    return !d.ignore && this.#t && !this.#t(d.path, d) && (d.ignore = true), l ? (this.#h = d, this.#c = d.ignore ? _e : Me) : (this.#c = X, this.position = this.offset, this.#m = !d.ignore), { type: "entry", entry: d };
  }
  #A(e, t, s) {
    this.#u = this.#w = this.#k = void 0;
    let n = s ? e.size : 0;
    n && (this.#f = e, this.#p = n, this.#l = 512 * Math.ceil(n / 512), this.#c = _e, this.#b = true), this.warn("TAR_ENTRY_INVALID", t, { header: e });
  }
  #d(e, t) {
    throw this.#S = true, this.#r = this.#y = void 0, this.#s.length = 0, this.#o = 0, this.#c = X, this.#v = 2, ge(this.#e, "TAR_BAD_ARCHIVE", e, { header: t, recoverable: false });
  }
  #z(e) {
    let t = this.#f, s = t.type;
    if (s === "NextFileHasLongPath") {
      this.#w = Mt(e);
      return;
    }
    if (s === "NextFileHasLongLinkpath") {
      this.#k = Mt(e);
      return;
    }
    let n = s === "GlobalExtendedHeader", r;
    try {
      r = Y.parseBytes(e, n ? this.#E : void 0, n);
    } catch (o) {
      this.#d(o.message, t);
    }
    if (!n) {
      (r.path !== void 0 && this.#w !== void 0 || r.linkpath !== void 0 && this.#k !== void 0) && this.#d("PAX name after a GNU long name", t), this.#u = r;
      return;
    }
    (r.size !== void 0 || r.path !== void 0 || r.linkpath !== void 0) && this.#d("size or path in a global PAX header", t), this.#E = r;
  }
};
var os = 16 * 1024 * 1024;
var _t = 64 * 1024;
var as = 1024 * 1024;
var Be = /* @__PURE__ */ Symbol.for("tar.readFile.skip");
var lt = () => {
};
var ke = (i2) => Math.max(512, ...i2.map((e) => e.headLength));
var ls = (i2) => {
  try {
    let e = new R(i2);
    return e.cksumValid || e.nullBlock;
  } catch {
    return false;
  }
};
var Se = (i2, e, t = "") => i2.find((s) => s.detect(e)) ?? (ls(e) ? void 0 : i2.find((s) => s.extensions?.some((n) => t.endsWith(n))));
var It = (i2) => typeof i2.maxDecompressionRatio == "number" ? i2.maxDecompressionRatio : 1e3;
var He = (i2, e) => ge(i2, "TAR_ABORT", e, { recoverable: false });
var Bt = (i2, e, t) => He(i2, new Error(`max decompression ratio exceeded: ${e.toFixed(2)} > ${t}`));
var ds = () => new TypeError("The body of an entry cannot be read after a later entry");
var xe = class {
  parser;
  current;
  ended = false;
  constructor(e) {
    this.parser = e;
  }
  entry() {
    if (this.current = void 0, this.ended) return null;
    for (let e; e = this.parser.next(); ) {
      if (e.type === "end") return this.ended = true, null;
      if (e.type === "entry" && !e.entry.ignore) return this.current = e.entry;
    }
  }
  body(e) {
    if (e !== this.current) throw ds();
    let t = this.parser.next();
    if (t) return t.type === "body" ? t.data : (this.current = void 0, null);
  }
};
var Ht = (i2, e) => {
  if (i2.current) return;
  let t = i2.parser.bodyRemain;
  t && e[Be]?.(t) && i2.parser.skipBody();
};
var fs = (i2) => {
  if (E(i2)) return [i2].values();
  if (nt(i2)) return [new Uint8Array(i2)].values();
  if (U(i2) && (i2 = i2.stream()), Le(i2)) {
    let e = i2.getReader();
    return { next: () => e.read(), return: () => e.cancel() };
  }
  return Symbol.asyncIterator in i2 ? i2[Symbol.asyncIterator]() : i2[Symbol.iterator]();
};
var S = class {
  parser;
  #e;
  #t;
  #i;
  #s;
  #r;
  #n;
  #a = false;
  constructor(e, t = {}) {
    t = x(t);
    let s = t.platform === "win32";
    this.parser = new B(t, (n, r, o) => new we(n, r, o, s, this)), this.#e = new xe(this.parser), this.#t = t, this.#i = fs(e);
  }
  poll() {
    return this.#a ? null : this.#e.entry();
  }
  readBody(e) {
    return this.#e.body(e);
  }
  fill() {
    return this.#n ??= this.#o();
  }
  async #o() {
    try {
      let e = this.#s ??= await this.#c(this.#i), t = this.#r;
      this.#r = void 0, e === this.#i && Ht(this.#e, e);
      let s = t ? { value: t, done: false } : await e.next();
      s.done ? this.parser.end() : this.parser.push(s.value);
    } finally {
      this.#n = void 0;
    }
  }
  async #c(e) {
    let t = this.#t, s = [...t.codecs ?? [], T], n = ke(s), r;
    for (; !r || r.length < n; ) {
      let u = await e.next();
      if (u.done) break;
      r = r ? P([r, u.value]) : u.value;
    }
    let o = r && Se(s, r, t.file);
    if (!o) return this.#r = r, e;
    let a = 0, c = 0, { readable: h, writable: l } = o.decompress(), d = l.getWriter(), f = h.getReader(), p = false;
    (async () => {
      try {
        for (; ; ) {
          if (await d.ready, p) return;
          let u = r ? { value: r, done: false } : await e.next();
          if (r = void 0, p) return;
          if (u.done) return await d.close();
          a += u.value.length, await d.write(u.value);
        }
      } catch (u) {
        p || await d.abort(u).catch(lt);
      }
    })();
    let m = It(t);
    return { next: async () => {
      let u = await f.read().catch((v) => {
        throw He(t, v);
      });
      if (!u.done) {
        c += u.value.length;
        let v = c / a;
        if (v > m) throw Bt(t, v, m);
      }
      return u;
    }, return: async () => (p = true, await f.cancel().catch(lt), await d.abort().catch(lt), await e.return?.(), { value: void 0, done: true }) };
  }
  async next() {
    try {
      for (; ; ) {
        let e = this.poll();
        if (e) return { value: e, done: false };
        if (e === null) break;
        await this.fill();
      }
    } catch (e) {
      throw await this.return(), e;
    }
    return this.return();
  }
  async return() {
    return this.#a || (this.#a = true, this.#e.current = void 0, await (this.#s ?? this.#i).return?.()), { value: void 0, done: true };
  }
  [Symbol.asyncIterator]() {
    return this;
  }
};
var dt = (i2, e) => new S(i2, e);
var $e = ["|", "<", ">", "?", ":"];
var ft = $e.map((i2) => String.fromCodePoint(61440 + Number(i2.codePointAt(0))));
var ps = new Map($e.map((i2, e) => [i2, ft[e]]));
var us = new Map(ft.map((i2, e) => [i2, $e[e]]));
var ws = new TextEncoder();
var ys = 16 * 1024 * 1024;
var Te = 64 * 1024;
var qe = 4 * Te;
var Ri = 64 * 1024;
var it = 64 * 1024;
var st = (i2, e = false, t) => {
  let s, n, r = false, o = false, a, c, h = e ? new Uint8Array(it) : void 0, l = 0, d = (m) => new Promise((u) => {
    a = u, i2.write(m, () => u());
  }), f = async (m) => {
    l && await d(m.subarray(0, l)), l = 0;
  }, p = () => {
    o = true, a?.(), c?.();
  }, w = () => {
    p(), i2.destroy();
  };
  return i2.pause(), i2.on("data", (m) => {
    t?.(m), t = void 0, r = false, i2.pause(), s.enqueue(m);
  }), i2.on("end", () => {
    o || s.close();
  }), i2.on("error", (m) => {
    s.error(m), n.error(m), p();
  }), i2.on("close", p), { readable: new ReadableStream({ start: (m) => {
    s = m;
  }, pull: () => {
    r = true, c?.(), i2.resume();
  }, cancel: (m) => {
    n.error(m), w();
  } }, { highWaterMark: 0 }), writable: new WritableStream({ start: (m) => {
    n = m;
    let { signal: u } = m;
    u.addEventListener("abort", () => {
      s.error(u.reason), w();
    });
  }, write: async (m) => {
    h ? (l + m.length > it && await f(h), m.length > it ? await d(m) : (h.set(m, l), l += m.length)) : await d(m), !r && !o && await new Promise((u) => c = u);
  }, close: async () => {
    h && await f(h), await new Promise((m) => {
      a = m, i2.end();
    });
  } }) };
};
var Cs = (i2) => i2 >= Ls.MAX_LENGTH ? {} : { maxOutputLength: Math.max(1, Math.floor(i2)) };
var vt = (i2, e, t, s, n) => ({ ...i2, decompress: () => st(t({ chunkSize: it })), compress: (r) => st(e(r), true), decompressSync: (r, { maxOutputLength: o }) => {
  try {
    return n(r, Cs(o));
  } catch (a) {
    throw a?.code !== "ERR_BUFFER_TOO_LARGE" ? a : new Error(`max decompression ratio exceeded: the output is larger than ${o} bytes`);
  }
}, compressSync: s });
var Oi = (i2) => {
  i2[9] = 255;
};
var Et = (i2 = Us) => {
  let { createBrotliCompress: e, createBrotliDecompress: t, brotliCompressSync: s, brotliDecompressSync: n, createZstdCompress: r, createZstdDecompress: o, zstdCompressSync: a, zstdDecompressSync: c } = i2, l = [{ ...vt({ name: "gzip", headLength: 2, detect: (d) => d[0] === 31 && d[1] === 139 }, i2.createGzip, i2.createGunzip, i2.gzipSync, i2.gunzipSync), compress: ({ portable: d, ...f } = {}) => st(i2.createGzip(f), true, d ? Oi : void 0), compressSync: (d, { portable: f, ...p } = {}) => {
    let w = i2.gzipSync(d, p);
    return f && Oi(w), w;
  } }];
  return e && t && s && n && l.push(vt({ name: "brotli", headLength: 0, detect: () => false, extensions: [".tar.br", ".tbr"] }, e, t, s, n)), r && o && a && c && l.push(vt({ name: "zstd", headLength: 4, detect: (d) => d[0] === 40 && d[1] === 181 && d[2] === 47 && d[3] === 253 }, r, o, a, c)), l;
};
var ee = Ms;
var Is = process.platform === "win32" ? "win32" : "posix";
var Bs = Et();
var g = (i2, e, t) => {
  let s = y(i2);
  return s.fs ??= e, s.platform ??= Is, s.codecs = [...s.codecs ?? [], ...Bs], t && (s.cwd = _s(s.cwd ?? ""), s.processUid ??= process.getuid?.(), s.processGid ??= process.getgid?.(), s.processUname ??= process.env.USER, s.chmod && (s.processUmask ??= process.umask())), s;
};
var To = (i2, e = {}) => dt(i2, g(e, ee, false));

// ../packages/core/src/repo/fromGitHub.ts
var SKIP_DIRS = /* @__PURE__ */ new Set(["node_modules", "bower_components", "vendor", "dist", ".git"]);
var TEXT_EXTENSIONS = /* @__PURE__ */ new Set([
  "js",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "json",
  "html",
  "htm",
  "css",
  "scss",
  "less",
  "md",
  "txt",
  "xml",
  "yml",
  "yaml"
]);
var DOT_CONFIG_NAMES = /* @__PURE__ */ new Set([".jshintrc", ".editorconfig"]);
var SIZE_CAP_BYTES2 = 300 * 1024;
var BINARY_SNIFF_BYTES2 = 8 * 1024;
var MAX_TARBALL_BYTES = 25 * 1024 * 1024;
var MAX_FILE_COUNT = 4e3;
function parseGitHubUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error(`fromGitHub: not a valid URL: ${url}`);
  }
  if (u.hostname !== "github.com") {
    throw new Error(`fromGitHub: expected github.com, got ${u.hostname}`);
  }
  const parts = u.pathname.split("/").filter(Boolean);
  if (parts.length < 2) {
    throw new Error(`fromGitHub: URL must include <owner>/<repo>: ${url}`);
  }
  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/, "");
  let ref;
  if (parts[2] === "tree" && parts.length >= 4) {
    ref = parts.slice(3).join("/");
  }
  if (!owner || !repo) {
    throw new Error(`fromGitHub: could not extract owner/repo from ${url}`);
  }
  return { owner, repo, ref };
}
function extensionOf(name) {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return "";
  return name.slice(dot + 1).toLowerCase();
}
function isMinified(name) {
  return /\.min\.(js|css)$/i.test(name);
}
function looksLikeTextBuffer(buf) {
  const slice = buf.subarray(0, BINARY_SNIFF_BYTES2);
  for (let i2 = 0; i2 < slice.length; i2++) {
    if (slice[i2] === 0) return false;
  }
  return true;
}
async function fetchApiMeta(owner, repo, fetchImpl) {
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}`;
  try {
    const res = await fetchImpl(apiUrl, {
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
    });
    if (res.status === 403) {
      return { data: null, warning: `GitHub API rate-limited (403) for ${owner}/${repo}`, defaultBranch: null };
    }
    if (res.status === 404) {
      return { data: null, warning: `GitHub repo not found (404): ${owner}/${repo}`, defaultBranch: null };
    }
    if (!res.ok) {
      return { data: null, warning: `GitHub API returned ${res.status} for ${owner}/${repo}`, defaultBranch: null };
    }
    const data = await res.json();
    return { data, warning: null, defaultBranch: data.default_branch ?? null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { data: null, warning: `GitHub API fetch failed: ${msg}`, defaultBranch: null };
  }
}
function buildMeta(owner, repo, coords, apiData, warnings) {
  const meta = {
    name: apiData?.name ?? repo,
    url: `https://github.com/${owner}/${repo}`,
    warnings
  };
  if (apiData) {
    if (apiData.description) meta.description = apiData.description;
    if (typeof apiData.stargazers_count === "number") meta.stars = apiData.stargazers_count;
    if (apiData.created_at) meta.firstCommit = apiData.created_at;
    if (apiData.pushed_at) meta.lastCommit = apiData.pushed_at;
    if (apiData.license) {
      const lic = apiData.license;
      meta.license = lic.spdx_id ?? lic.name ?? void 0;
    }
  }
  return meta;
}
async function streamTarball(tarStream, warnings) {
  const files = /* @__PURE__ */ new Map();
  let totalBytes = 0;
  let fileCount = 0;
  let topPrefix = null;
  for await (const entry of To(tarStream)) {
    const rawPath = entry.path;
    const normalized = rawPath.replace(/^\.\//, "");
    if (topPrefix === null && normalized !== "" && normalized.endsWith("/") && !normalized.slice(0, -1).includes("/")) {
      topPrefix = normalized;
    }
    if (topPrefix === null && entry.type === "File" && normalized.includes("/")) {
      topPrefix = normalized.slice(0, normalized.indexOf("/") + 1);
    }
    const relPath = topPrefix && normalized.startsWith(topPrefix) ? normalized.slice(topPrefix.length) : normalized;
    if (entry.type !== "File" || relPath === "") continue;
    fileCount++;
    if (fileCount > MAX_FILE_COUNT) {
      throw new Error(
        `fromGitHub: tarball exceeds ${MAX_FILE_COUNT} files limit \u2014 aborting extraction`
      );
    }
    const size = entry.size ?? 0;
    totalBytes += size;
    if (totalBytes > MAX_TARBALL_BYTES) {
      throw new Error(
        `fromGitHub: tarball exceeds ${MAX_TARBALL_BYTES / (1024 * 1024)} MB size limit \u2014 aborting extraction`
      );
    }
    const segments = relPath.split("/");
    const name = segments[segments.length - 1];
    if (segments.slice(0, -1).some((s) => SKIP_DIRS.has(s))) continue;
    if (isMinified(name)) {
      warnings.push(`skipped minified: ${relPath}`);
      continue;
    }
    if (size > SIZE_CAP_BYTES2) {
      warnings.push(`skipped oversized: ${relPath}`);
      continue;
    }
    const admitted = await entry.bytes();
    const ext = extensionOf(name);
    const isText = TEXT_EXTENSIONS.has(ext) || DOT_CONFIG_NAMES.has(name) || looksLikeTextBuffer(admitted);
    if (!isText) continue;
    files.set(relPath, new TextDecoder("utf-8", { fatal: false }).decode(admitted));
  }
  return files;
}
async function fromGitHub(url, opts = {}) {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const coords = parseGitHubUrl(url);
  const { owner, repo } = coords;
  const warnings = [];
  let ref = coords.ref;
  let apiData = null;
  if (!ref) {
    const { data, warning, defaultBranch } = await fetchApiMeta(owner, repo, fetchImpl);
    if (warning) warnings.push(warning);
    apiData = data;
    if (defaultBranch) {
      ref = defaultBranch;
    } else {
      ref = "master";
      warnings.push(`fromGitHub: could not determine default branch, falling back to "master"`);
    }
  } else {
    const { data, warning } = await fetchApiMeta(owner, repo, fetchImpl);
    if (warning) warnings.push(warning);
    apiData = data;
  }
  const meta = buildMeta(owner, repo, coords, apiData, warnings);
  const tarballUrlFor = (r) => `https://codeload.github.com/${owner}/${repo}/tar.gz/${encodeURIComponent(r)}`;
  const candidateRefs = coords.ref ? [coords.ref] : apiData?.default_branch ? [ref] : [ref, "main"];
  let tarResponse = null;
  let lastStatus = 0;
  for (const candidate of candidateRefs) {
    const url2 = tarballUrlFor(candidate);
    let res;
    try {
      res = await fetchImpl(url2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`fromGitHub: failed to fetch tarball from ${url2}: ${msg}`);
    }
    if (res.ok) {
      tarResponse = res;
      break;
    }
    lastStatus = res.status;
  }
  if (!tarResponse) {
    const refDesc = candidateRefs.join('" then "');
    throw new Error(
      `fromGitHub: tarball request failed with status ${lastStatus} (tried "${refDesc}")`
    );
  }
  if (!tarResponse.body) {
    throw new Error(`fromGitHub: tarball response body is null for ${tarballUrlFor(candidateRefs[0])}`);
  }
  const files = await streamTarball(tarResponse.body, meta.warnings);
  return { files, meta };
}

// ../packages/core/src/autopsy/runAutopsy.ts
var SEVERITY_RANK = { fatal: 0, grave: 1, haunting: 2 };
var CHARGE = { fatal: 25, grave: 10, haunting: 3 };
var NO_DATE = "9999-12-31";
function tableIndex(ruleId) {
  const i2 = grimoireRules.findIndex((r) => r.id === ruleId);
  return i2 === -1 ? Number.MAX_SAFE_INTEGER : i2;
}
function sortFindings(findings) {
  return [...findings].sort((a, b) => {
    const s = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (s !== 0) return s;
    if (a.ruleId !== b.ruleId) return a.ruleId < b.ruleId ? -1 : 1;
    if (a.file !== b.file) return a.file < b.file ? -1 : 1;
    return a.line - b.line;
  });
}
function isNecromancerArtifact(path) {
  return path.startsWith(".kiro/") || path === "NECROMANCER.md" || path === "necromancer.soul.json";
}
function runRule(rule, repo) {
  const findings = [];
  for (const path of [...repo.files.keys()].sort()) {
    if (isNecromancerArtifact(path)) continue;
    if (!rule.appliesTo.test(path)) continue;
    const content = repo.files.get(path);
    if (content === void 0) continue;
    for (const hit of rule.match(content, path)) {
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        title: rule.title,
        file: path,
        line: hit.line,
        evidence: hit.evidence,
        cure: rule.cure,
        ...rule.diedOn !== void 0 ? { diedOn: rule.diedOn } : {}
      });
    }
  }
  return findings;
}
function firstSentence(text) {
  const trimmed = text.trim();
  if (trimmed === "") return "";
  const dot = trimmed.indexOf(".");
  return dot === -1 ? trimmed : trimmed.slice(0, dot + 1);
}
function readmeSentence(repo) {
  const readmeKey = [...repo.files.keys()].sort().find((p) => /^readme(\.md|\.txt|)$/i.test(p.split("/").pop() ?? p));
  if (readmeKey === void 0) return "";
  const lines = (repo.files.get(readmeKey) ?? "").split("\n");
  for (const line of lines) {
    const t = line.trim();
    if (t === "") continue;
    if (t.startsWith("#")) continue;
    if (t.includes("[![")) continue;
    return firstSentence(t);
  }
  return "";
}
function describe(repo, meta) {
  const pkg = [...repo.files.keys()].sort().find((p) => p === "package.json");
  const pkgDescription = pkg ? parsePkgDescription(repo.files.get(pkg) ?? "") : "";
  const candidates = [pkgDescription, meta.description ?? "", readmeSentence(repo)];
  for (const c of candidates) if (c.trim() !== "") return firstSentence(c);
  return "";
}
function parsePkgDescription(content) {
  try {
    const parsed = JSON.parse(content);
    return typeof parsed.description === "string" ? parsed.description : "";
  } catch {
    return "";
  }
}
function buildEpitaph(repo) {
  const meta = repo.meta;
  let epitaph = `Here lies ${meta.name}.`;
  if (meta.firstCommit !== void 0 && meta.lastCommit !== void 0) {
    epitaph += ` ${meta.firstCommit.slice(0, 4)}\u2013${meta.lastCommit.slice(0, 4)}.`;
  }
  const description = describe(repo, meta);
  if (description !== "") epitaph += ` ${description}`;
  return epitaph;
}
function computeVitality(findings) {
  const charged = /* @__PURE__ */ new Map();
  for (const f of findings) {
    if (!charged.has(f.ruleId)) charged.set(f.ruleId, CHARGE[f.severity]);
  }
  let vitality = 100;
  for (const cost of charged.values()) vitality -= cost;
  return Math.max(0, vitality);
}
function deriveCauseOfDeath(findings) {
  const fatal = findings.filter((f) => f.severity === "fatal").sort(
    (a, b) => (a.diedOn ?? NO_DATE).localeCompare(b.diedOn ?? NO_DATE) || tableIndex(a.ruleId) - tableIndex(b.ruleId) || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) || a.line - b.line
  );
  return fatal[0] ?? null;
}
function runAutopsy(repo) {
  const all = [];
  for (const rule of grimoireRules) {
    all.push(...runRule(rule, repo));
  }
  const findings = sortFindings(all);
  const counts = { fatal: 0, grave: 0, haunting: 0 };
  for (const f of findings) counts[f.severity]++;
  return {
    meta: repo.meta,
    findings,
    causeOfDeath: deriveCauseOfDeath(findings),
    vitality: computeVitality(findings),
    epitaph: buildEpitaph(repo),
    counts
  };
}

// ../packages/core/src/soul/braceScanner.ts
function skipRegion(src, i2) {
  const ch = src[i2];
  if (ch === "'" || ch === '"') {
    let j = i2 + 1;
    while (j < src.length) {
      if (src[j] === "\\") {
        j += 2;
        continue;
      }
      if (src[j] === ch) return j + 1;
      j++;
    }
    return j;
  }
  if (ch === "`") {
    let j = i2 + 1;
    while (j < src.length) {
      if (src[j] === "\\") {
        j += 2;
        continue;
      }
      if (src[j] === "`") return j + 1;
      if (src[j] === "$" && src[j + 1] === "{") {
        let depth = 1;
        j += 2;
        while (j < src.length && depth > 0) {
          const c = src[j];
          if (c === "\\") {
            j += 2;
            continue;
          }
          if (c === "'" || c === '"' || c === "`") {
            j = skipRegion(src, j);
            continue;
          }
          if (c === "{") depth++;
          else if (c === "}") depth--;
          j++;
        }
        continue;
      }
      j++;
    }
    return j;
  }
  if (ch === "/" && src[i2 + 1] === "/") {
    const nl = src.indexOf("\n", i2);
    return nl === -1 ? src.length : nl + 1;
  }
  if (ch === "/" && src[i2 + 1] === "*") {
    const end = src.indexOf("*/", i2 + 2);
    return end === -1 ? src.length : end + 2;
  }
  return i2 + 1;
}
function isRegionStart(src, i2) {
  const ch = src[i2];
  return ch === "'" || ch === '"' || ch === "`" || ch === "/" && (src[i2 + 1] === "/" || src[i2 + 1] === "*");
}
function findBlock(src, openPos) {
  if (src[openPos] !== "{") return null;
  let depth = 0;
  let i2 = openPos;
  while (i2 < src.length) {
    const ch = src[i2];
    if (isRegionStart(src, i2)) {
      i2 = skipRegion(src, i2);
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return { start: openPos, end: i2 };
    }
    i2++;
  }
  return null;
}
function unquote(s) {
  const t = s.trim();
  if (t.length >= 2) {
    const a = t[0];
    const b = t[t.length - 1];
    if (a === "'" && b === "'" || a === '"' && b === '"') {
      return t.slice(1, -1);
    }
  }
  return t;
}
function topLevelPairs(block) {
  const pairs = [];
  const stack = [];
  let keyStart = -1;
  let keyEnd = -1;
  let colonSeen = false;
  let valueStart = -1;
  const atTop = () => stack.length === 0;
  const flush = (end) => {
    if (keyStart !== -1 && colonSeen && valueStart !== -1) {
      const key = unquote(block.slice(keyStart, keyEnd));
      if (key !== "") {
        const raw = block.slice(valueStart, end);
        pairs.push({ key, value: raw.trim(), rawValue: raw });
      }
    }
    keyStart = -1;
    keyEnd = -1;
    colonSeen = false;
    valueStart = -1;
  };
  let i2 = 0;
  const n = block.length;
  while (i2 < n) {
    const ch = block[i2];
    if (isRegionStart(block, i2)) {
      const j = skipRegion(block, i2);
      const isComment = block[i2] === "/";
      if (atTop() && !colonSeen && !isComment) {
        if (keyStart === -1) keyStart = i2;
        keyEnd = j;
      }
      i2 = j;
      continue;
    }
    if (ch === "{" || ch === "[" || ch === "(") {
      if (atTop() && colonSeen && valueStart === -1) valueStart = i2;
      stack.push(ch);
      i2++;
      continue;
    }
    const closer = ch === "}" ? "{" : ch === "]" ? "[" : ch === ")" ? "(" : "";
    if (closer && !atTop() && stack[stack.length - 1] === closer) {
      stack.pop();
      i2++;
      continue;
    }
    if (atTop()) {
      if (!colonSeen) {
        if (ch === ":") {
          colonSeen = true;
          valueStart = i2 + 1;
        } else if (ch === ",") {
          keyStart = keyEnd = -1;
        } else if (!/\s/.test(ch)) {
          if (keyStart === -1) keyStart = i2;
          keyEnd = i2 + 1;
        }
        i2++;
        continue;
      }
      if (ch === ",") {
        flush(i2);
      }
      i2++;
      continue;
    }
    i2++;
  }
  if (keyStart !== -1 && colonSeen && valueStart !== -1) {
    const key = unquote(block.slice(keyStart, keyEnd));
    if (key !== "") {
      const raw = block.slice(valueStart, n);
      pairs.push({ key, value: raw.trim(), rawValue: raw });
    }
  }
  return pairs;
}

// ../packages/core/src/soul/extract.ts
var SCAN_RE = /\.(js|mjs|cjs|ts|tsx|html|htm)$/i;
var DOM_RE = /\.(js|mjs|cjs|ts|tsx)$/i;
function serialiseLiteral(raw) {
  const v = raw.trim();
  const str = /^(['"])((?:\\.|[\s\S])*?)\1$/.exec(v);
  if (str) {
    return str[2].replace(/\\(['"\\nrt])/g, (_all, ch) => {
      switch (ch) {
        case "n":
          return "\n";
        case "r":
          return "\r";
        case "t":
          return "	";
        default:
          return ch;
      }
    });
  }
  if (/^-?\d+(?:\.\d+)?$/.test(v)) return v;
  if (v === "true" || v === "false" || v === "null" || v === "undefined") return v;
  if (/^function[\s(]/.test(v)) return "function";
  if (/^[\w$]*\s*=>/.test(v) || /^\([\s\S]*?\)\s*=>/.test(v)) return "function";
  return v.slice(0, 160);
}
function sortObject(obj) {
  const out = {};
  for (const k2 of Object.keys(obj).sort()) out[k2] = obj[k2];
  return out;
}
function functionBodyFrom(src, from) {
  const open2 = src.indexOf("(", from);
  if (open2 === -1) return src.slice(from);
  let depth = 0;
  let i2 = open2;
  while (i2 < src.length) {
    const ch = src[i2];
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) break;
    }
    i2++;
  }
  const brace = src.indexOf("{", i2);
  if (brace === -1) return src.slice(from);
  const block = findBlock(src, brace);
  return block ? src.slice(block.start, block.end + 1) : src.slice(from);
}
var PLUGIN_WRAPPER_RE = /\(\s*function\s*\(\s*\$\s*\)|\$\s*\(\s*(?:jQuery|\$)\s*\)/;
var PLUGIN_EXTEND_RE = /\$\s*\.\s*extend\s*\(\s*\{\s*(\w+)\s*:\s*function\s*\(/g;
var JQUERY_FN_RE = /\$\s*\.\s*fn\s*\.\s*(\w+)\s*=/g;
var CJS_RE = /module\s*\.\s*exports\s*=\s*([A-Za-z_$][\w$]*)?/g;
var ESM_RE = /^export\s+(?:async\s+)?function\s+(\w+)|^export\s+const\s+(\w+)|^export\s+default\s+(?:async\s+)?function\s*(\w*)/gm;
var GLOBAL_RE = /\bwindow\s*\.\s*(\w+)\s*=/g;
function findEntries(file, src) {
  const entries = [];
  if (PLUGIN_WRAPPER_RE.test(src)) {
    let m2;
    PLUGIN_EXTEND_RE.lastIndex = 0;
    while ((m2 = PLUGIN_EXTEND_RE.exec(src)) !== null) {
      entries.push({
        kind: "jquery-plugin",
        name: m2[1],
        file,
        body: functionBodyFrom(src, m2.index + m2[0].length - 1)
      });
    }
  }
  let m;
  JQUERY_FN_RE.lastIndex = 0;
  while ((m = JQUERY_FN_RE.exec(src)) !== null) {
    entries.push({
      kind: "jquery-fn",
      name: m[1],
      file,
      body: functionBodyFrom(src, m.index + m[0].length)
    });
  }
  CJS_RE.lastIndex = 0;
  const cjsNames = /* @__PURE__ */ new Set();
  while ((m = CJS_RE.exec(src)) !== null) {
    const name = m[1] ?? "module.exports";
    if (cjsNames.has(name)) continue;
    cjsNames.add(name);
    entries.push({ kind: "cjs", name, file, body: src });
  }
  ESM_RE.lastIndex = 0;
  while ((m = ESM_RE.exec(src)) !== null) {
    const name = m[1] ?? m[2] ?? m[3] ?? "default";
    entries.push({ kind: "esm", name: name || "default", file, body: src });
  }
  GLOBAL_RE.lastIndex = 0;
  while ((m = GLOBAL_RE.exec(src)) !== null) {
    entries.push({ kind: "global", name: m[1], file, body: src });
  }
  return entries;
}
var DEFAULTS_RE = /(?:\$|jQuery)\s*\.\s*extend\s*\(\s*\{|Object\s*\.\s*assign\s*\(\s*\{/;
function extractOptions(body) {
  const m = DEFAULTS_RE.exec(body);
  if (!m) return {};
  const open2 = m.index + m[0].length - 1;
  const block = findBlock(body, open2);
  if (!block) return {};
  const inner = body.slice(block.start + 1, block.end);
  const out = {};
  for (const pair of topLevelPairs(inner)) {
    out[pair.key] = serialiseLiteral(pair.rawValue);
  }
  return sortObject(out);
}
var ASSIGN2_RE = /(\w+)\.(\w+)\s*=/g;
var ASSIGN3_RE = /(\w+)\.(\w+)\.(\w+)\s*=/g;
function notComparator(src, end) {
  return src[end] !== "=";
}
function isCallArgument(body, name) {
  const re = new RegExp(`\\(\\s*${name}\\s*[,)]`);
  return re.test(body);
}
function extractPayloads(body, mode = "callback") {
  const keys = /* @__PURE__ */ new Map();
  const topProps = /* @__PURE__ */ new Map();
  const add = (obj, key, isTop, emit) => {
    if (emit) {
      if (!keys.has(obj)) keys.set(obj, /* @__PURE__ */ new Set());
      keys.get(obj).add(key);
    }
    if (isTop) {
      if (!topProps.has(obj)) topProps.set(obj, /* @__PURE__ */ new Set());
      topProps.get(obj).add(key);
    }
  };
  let m;
  ASSIGN2_RE.lastIndex = 0;
  while ((m = ASSIGN2_RE.exec(body)) !== null) {
    const end = m.index + m[0].length;
    if (!notComparator(body, end)) continue;
    const [, obj, prop] = m;
    add(obj, prop, true, false);
    let i2 = end;
    while (i2 < body.length && /\s/.test(body[i2])) i2++;
    if (body[i2] === "{") {
      const block = findBlock(body, i2);
      if (block) {
        const inner = body.slice(block.start + 1, block.end);
        for (const pair of topLevelPairs(inner)) add(obj, `${prop}.${pair.key}`, false, true);
      } else {
        add(obj, prop, true, true);
      }
    } else {
      add(obj, prop, true, true);
    }
  }
  ASSIGN3_RE.lastIndex = 0;
  while ((m = ASSIGN3_RE.exec(body)) !== null) {
    if (!notComparator(body, m.index + m[0].length)) continue;
    const [, obj, p2, p3] = m;
    add(obj, `${p2}.${p3}`, false, true);
  }
  const out = {};
  for (const [obj, set] of keys) {
    const top = topProps.get(obj) ?? /* @__PURE__ */ new Set();
    if (top.size < 5) continue;
    if (mode === "callback" ? !isCallArgument(body, obj) : !new RegExp(`\\breturn\\s+${obj}\\s*;`).test(body)) continue;
    out[obj] = [...set].sort();
  }
  return out;
}
var SELECTOR_RES = [
  /\$\(\s*(['"])((?:(?!\1)[\s\S])*)\1/g,
  /querySelector(?:All)?\s*\(\s*(['"])((?:(?!\1)[\s\S])*)\1/g
];
var CLASS_METHOD_RE = /(?:add|remove|toggle|has)Class\s*\(\s*(['"])((?:(?!\1)[\s\S])*)\1/g;
function collectSelectors(src) {
  const classes = /* @__PURE__ */ new Set();
  const ids = /* @__PURE__ */ new Set();
  for (const re of SELECTOR_RES) {
    re.lastIndex = 0;
    let m2;
    while ((m2 = re.exec(src)) !== null) {
      const selector = m2[2];
      for (const token of selector.split(/[\s,>+~]+/)) {
        for (const id of token.match(/#([\w-]+)/g) ?? []) ids.add(id.slice(1));
        for (const cls of token.match(/\.([\w-]+)/g) ?? []) classes.add(cls.slice(1));
      }
    }
  }
  CLASS_METHOD_RE.lastIndex = 0;
  let m;
  while ((m = CLASS_METHOD_RE.exec(src)) !== null) {
    for (const cls of m[2].split(/[\s,]+/)) {
      if (cls) classes.add(cls.replace(/^\./, ""));
    }
  }
  return { classes, ids };
}
function payloadsWithHelpers(body, fileSrc) {
  const out = extractPayloads(body);
  const helperCall = /\.\w+\(\s*(\w+)\(/g;
  let m;
  const helpers = /* @__PURE__ */ new Set();
  while ((m = helperCall.exec(body)) !== null) helpers.add(m[1]);
  for (const name of [...helpers].sort()) {
    const decl = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{`).exec(fileSrc);
    if (!decl) continue;
    const block = findBlock(fileSrc, decl.index + decl[0].length - 1);
    if (!block) continue;
    const found = extractPayloads(fileSrc.slice(block.start + 1, block.end), "returned");
    for (const [obj, keys] of Object.entries(found)) {
      out[obj] = [.../* @__PURE__ */ new Set([...out[obj] ?? [], ...keys])].sort();
    }
  }
  return out;
}
function extractSoul(repo) {
  const rawEntries = [];
  const classes = /* @__PURE__ */ new Set();
  const ids = /* @__PURE__ */ new Set();
  const isTestPath = (p) => /(^|\/)(test|tests|__tests__|spec|fixtures)\//.test(p) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(p);
  const files = [...repo.files.keys()].filter((p) => SCAN_RE.test(p) && !isTestPath(p)).sort();
  for (const file of files) {
    const src = repo.files.get(file);
    rawEntries.push(...findEntries(file, src));
    if (DOM_RE.test(file)) {
      const dom = collectSelectors(src);
      for (const c of dom.classes) classes.add(c);
      for (const i2 of dom.ids) ids.add(i2);
    }
  }
  const seen = /* @__PURE__ */ new Set();
  const entries = [];
  for (const e of rawEntries) {
    const dedupeKey = `${e.kind}\0${e.name}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    entries.push({
      kind: e.kind,
      name: e.name,
      file: e.file,
      options: extractOptions(e.body),
      payloads: payloadsWithHelpers(e.body, repo.files.get(e.file) ?? "")
    });
  }
  entries.sort(
    (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name) || a.file.localeCompare(b.file)
  );
  return {
    version: 1,
    entries,
    dom: {
      classes: [...classes].sort(),
      ids: [...ids].sort()
    }
  };
}

// ../packages/core/src/soul/serialise.ts
function sortedRecord(record) {
  const out = {};
  for (const key of Object.keys(record).sort()) {
    Object.defineProperty(out, key, { value: record[key], enumerable: true, writable: true, configurable: true });
  }
  return out;
}
function sortedUnique(values) {
  return [...new Set(values)].sort();
}
function entryKey(e) {
  return `${e.name}\0${e.file}\0${e.kind}`;
}
function canonicaliseSoul(soul) {
  const entries = soul.entries.map((entry) => ({
    // Keys in alphabetical order: file, kind, name, options, payloads.
    file: entry.file,
    kind: entry.kind,
    name: entry.name,
    options: sortedRecord(entry.options),
    payloads: sortedRecord(
      Object.fromEntries(
        Object.entries(entry.payloads).map(([k2, keys]) => [k2, sortedUnique(keys)])
      )
    )
  })).sort((a, b) => entryKey(a) < entryKey(b) ? -1 : entryKey(a) > entryKey(b) ? 1 : 0);
  return {
    // Keys in alphabetical order: dom, entries, version.
    dom: {
      classes: sortedUnique(soul.dom.classes),
      ids: sortedUnique(soul.dom.ids)
    },
    entries,
    version: 1
  };
}
function serialiseSoul(soul) {
  return JSON.stringify(canonicaliseSoul(soul), null, 2);
}

// ../packages/core/src/exhume/ears.ts
function ears(parts) {
  const then = parts.then.replace(/\.$/, "");
  let prefix = "";
  if (parts.when !== void 0 && parts.if !== void 0) {
    prefix = `WHEN ${parts.when} AND IF ${parts.if} `;
  } else if (parts.when !== void 0) {
    prefix = `WHEN ${parts.when} `;
  } else if (parts.if !== void 0) {
    prefix = `IF ${parts.if} `;
  }
  return `${prefix}THE SYSTEM SHALL ${then}.`;
}

// ../packages/core/src/exhume/group.ts
var SEVERITY_RANK2 = { fatal: 0, grave: 1, haunting: 2 };
function groupFindings(findings) {
  const groups = /* @__PURE__ */ new Map();
  for (const f of findings) {
    let g2 = groups.get(f.ruleId);
    if (g2 === void 0) {
      g2 = {
        ruleId: f.ruleId,
        severity: f.severity,
        title: f.title,
        cure: f.cure,
        ...f.diedOn !== void 0 ? { diedOn: f.diedOn } : {},
        evidence: []
      };
      groups.set(f.ruleId, g2);
    }
    g2.evidence.push({ file: f.file, line: f.line, evidence: f.evidence });
  }
  const list = [...groups.values()].sort(
    (a, b) => SEVERITY_RANK2[a.severity] - SEVERITY_RANK2[b.severity] || (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0)
  );
  for (const g2 of list) {
    g2.evidence.sort(
      (a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) || a.line - b.line
    );
  }
  return list;
}

// ../packages/core/src/exhume/plan.ts
function buildPlan(autopsy, soul) {
  const groups = groupFindings(autopsy.findings);
  const cureReq = /* @__PURE__ */ new Map();
  let n = 0;
  for (const g2 of groups) cureReq.set(g2.ruleId, ++n);
  return {
    groups,
    cureReq,
    soulReq: n + 1,
    platformReq: n + 2,
    testsReq: n + 3
  };
}
function anyPayloadKey(soul, pred) {
  for (const entry of soul.entries) {
    for (const payload of Object.keys(entry.payloads).sort()) {
      for (const key of entry.payloads[payload]) {
        if (pred(key)) return true;
      }
    }
  }
  return false;
}

// ../packages/core/src/exhume/renderRequirements.ts
function renderRequirements(autopsy, soul) {
  const plan = buildPlan(autopsy, soul);
  const name = autopsy.meta.name;
  const lines = [];
  lines.push(`# Requirements: ${name} Resurrection`);
  lines.push("");
  lines.push("## Introduction");
  lines.push("");
  lines.push(
    `${autopsy.epitaph} This specification resurrects the project: it removes every cause of death recorded in the autopsy while preserving the legacy public contract (the soul).`
  );
  lines.push("");
  const cause = autopsy.causeOfDeath;
  lines.push(
    `Cause of death: ${cause ? `**${cause.title}** (\`${cause.ruleId}\`)${cause.diedOn ? `, the host died on ${cause.diedOn}` : ""}, first seen at \`${cause.file}:${cause.line}\`.` : "no single fatal cause was identified."}`
  );
  lines.push(
    `Vitality at time of death: ${autopsy.vitality}/100 (${autopsy.counts.fatal} fatal, ${autopsy.counts.grave} grave, ${autopsy.counts.haunting} haunting findings across ${plan.groups.length} distinct rules).`
  );
  lines.push("");
  lines.push("## Requirements");
  lines.push("");
  const groups = groupFindings(autopsy.findings);
  for (const g2 of groups) {
    const reqNo = plan.cureReq.get(g2.ruleId);
    lines.push(`### Requirement ${reqNo} \u2014 Cure: ${g2.title} (\`${g2.ruleId}\`)`);
    lines.push("");
    lines.push(
      `**Severity: ${g2.severity}${g2.diedOn ? `, died on ${g2.diedOn}` : ""}. ${g2.evidence.length} occurrence(s) found.**`
    );
    lines.push("");
    lines.push(
      ears({
        when: `${g2.ruleId} still matches any file in the repository`,
        then: `remove it and adopt ${g2.cure}`
      })
    );
    lines.push("");
    lines.push("**Acceptance criteria:**");
    lines.push("");
    g2.evidence.forEach((e, i2) => {
      lines.push(
        `${i2 + 1}. \`${e.file}:${e.line}\` \u2014 \`${e.evidence.replace(/`/g, "'")}\` no longer matches \`${g2.ruleId}\`.`
      );
    });
    lines.push("");
  }
  const soulReq = plan.soulReq;
  lines.push(`### Requirement ${soulReq} \u2014 Preserve the soul`);
  lines.push("");
  lines.push(
    ears({
      then: "preserve every legacy public entry point, option, callback payload and DOM hint recorded in `necromancer.soul.json`"
    })
  );
  lines.push("");
  lines.push("**Acceptance criteria:**");
  lines.push("");
  let ac = 0;
  for (const entry of soul.entries) {
    const optionList = Object.keys(entry.options).sort().map((k2) => `\`${k2}\` (default \`${entry.options[k2]}\`)`).join(", ") || "none";
    ac++;
    lines.push(
      `${ac}. Entry \`${entry.name}\` (${entry.kind}, \`${entry.file}\`) is still callable with options: ${optionList}.`
    );
    for (const payload of Object.keys(entry.payloads).sort()) {
      ac++;
      lines.push(
        `${ac}. Its \`${payload}\` payload still exposes the fields: ${entry.payloads[payload].map((k2) => `\`${k2}\``).join(", ")}.`
      );
    }
  }
  ac++;
  lines.push(
    `${ac}. DOM contract preserved \u2014 classes: ${soul.dom.classes.map((c) => `\`.${c}\``).join(", ") || "none"}; ids: ${soul.dom.ids.map((i2) => `#${i2}`).join(", ") || "none"}.`
  );
  lines.push("");
  const platformReq = plan.platformReq;
  lines.push(`### Requirement ${platformReq} \u2014 Runs on today's platform`);
  lines.push("");
  lines.push("**Acceptance criteria:**");
  lines.push("");
  lines.push(`1. ${ears({ when: "the package is installed", then: "require Node.js 20 (LTS) via the `engines` field" })}`);
  lines.push(
    `2. ${ears({ when: "the code runs in a browser", then: "support the evergreen browsers (current and previous major of Chrome, Edge, Firefox, Safari)" })}`
  );
  lines.push(`3. ${ears({ if: "any network request is made", then: "use HTTPS only" })}`);
  lines.push("");
  const testsReq = plan.testsReq;
  lines.push(`### Requirement ${testsReq} \u2014 Tests`);
  lines.push("");
  lines.push("**Acceptance criteria:**");
  lines.push("");
  lines.push(
    `1. ${ears({ then: "ship a test harness (vitest) with unit tests for every module and property-based tests (fast-check) for every correctness property in the design" })}`
  );
  lines.push(`2. ${ears({ when: "`npm test` runs", then: "exit 0 with no skipped or pending tests" })}`);
  lines.push("");
  return normalise(lines);
}
function normalise(lines) {
  const text = lines.join("\n").replace(/\n{3,}/g, "\n\n");
  return text.endsWith("\n") ? text : `${text}
`;
}

// ../packages/core/src/exhume/renderDesign.ts
function rationaleFor(g2) {
  if (g2.diedOn !== void 0) {
    return `The host was retired on ${g2.diedOn}; every call fails today.`;
  }
  const table = [
    [/^build:gulp3-array-deps$/, "Gulp 3 array-dependency tasks do not install or run on Node 20."],
    [/^build:node-sass$/, "node-sass is abandoned and fails to build on modern Node; Dart Sass is the supported implementation."],
    [/^build:compass$/, "Compass and the Ruby toolchain are dead; Dart Sass covers the styles."],
    [/^build:bower$/, "Bower is deprecated and its registry unreliable; npm is the supported package manager."],
    [/^insecure:/, "Browsers block mixed content; plain-HTTP scripts never load on HTTPS pages."],
    [/^net:jsonp$/, "JSONP is a security hazard and dead in practice; fetch with CORS is the supported pattern."],
    [/^deps:latest-pin$/, "`latest` pins are non-reproducible installs by definition."],
    [/^deps:old-node-engine$/, "The declared engine predates Node 12 and blocks modern tooling."],
    [/^deps:old-jquery$/, "jQuery 1.x/2.x are unsupported and carry known XSS advisories."],
    [/^web:appcache$/, "AppCache was removed from every evergreen browser; service workers replace it."],
    [/^web:document-write$/, "document.write breaks parser behaviour and blocks rendering."],
    [/^runtime:flash$/, "Flash player support ended 2020-12-31; canvas/video replace it."]
  ];
  for (const [re, text] of table) if (re.test(g2.ruleId)) return text;
  return `The ${g2.severity} rule \`${g2.ruleId}\` fires ${g2.evidence.length} time(s); the replacement removes the failure mode.`;
}
function renderDesign(autopsy, soul) {
  const plan = buildPlan(autopsy, soul);
  const name = autopsy.meta.name;
  const groups = plan.groups;
  const lines = [];
  lines.push(`# Design: ${name} Resurrection`);
  lines.push("");
  lines.push("## Architecture \u2014 before and after");
  lines.push("");
  lines.push("### Before (at time of death)");
  lines.push("");
  lines.push("```");
  lines.push("index.html");
  lines.push("  \u2514\u2500\u25BA jQuery 1.x/2.x (CDN, http://)");
  lines.push("        \u2514\u2500\u25BA jquery.simpleWeather.js (IIFE plugin)");
  lines.push("              \u251C\u2500\u25BA YQL / dead hosts (query.yahooapis.com, s.yimg.com)");
  lines.push("              \u251C\u2500\u25BA JSONP transport (callback=?)");
  lines.push("              \u2514\u2500\u25BA gulp 3 build, bower manifest, node < 12");
  lines.push("```");
  lines.push("");
  lines.push("### After (resurrection)");
  lines.push("");
  lines.push("```");
  lines.push("demo/index.html (HTTPS only)");
  lines.push("  \u2514\u2500\u25BA ESM module (src/simpleWeather.ts)");
  lines.push("        \u251C\u2500\u25BA fetch + CORS (Open-Meteo or equivalent live API)");
  lines.push("        \u251C\u2500\u25BA self-hosted SVG icon set");
  lines.push("        \u251C\u2500\u25BA vitest unit + property tests");
  lines.push("        \u2514\u2500\u25BA necromancer.soul.json drift check (.kiro/hooks/soul-drift.json)");
  lines.push("```");
  lines.push("");
  lines.push("## Cure table");
  lines.push("");
  lines.push("| # | Finding (severity, occurrences) | Replacement | Rationale |");
  lines.push("|---|---|---|---|");
  groups.forEach((g2, i2) => {
    const finding = `\`${g2.ruleId}\` \u2014 ${g2.title} (${g2.severity}, ${g2.evidence.length}\xD7)`;
    const replacement = g2.cure.replace(/\|/g, "\\|");
    const rationale = rationaleFor(g2).replace(/\|/g, "\\|");
    lines.push(`| ${i2 + 1} | ${finding} | ${replacement} | ${rationale} |`);
  });
  lines.push("");
  lines.push(
    `Cures are applied top to bottom; the order matches the requirement order (fatal first, then grave, then haunting). Each cure traces to Requirement ${groups.length > 0 ? `1\u2013${groups.length}` : "\u2014"} in \`requirements.md\`.`
  );
  lines.push("");
  lines.push("## Correctness properties");
  lines.push("");
  lines.push(
    "Every property below is enforced by a fast-check property test in the resurrected codebase. Each soul callback payload gets one property; each numeric conversion found in the source gets one property."
  );
  lines.push("");
  let p = 0;
  for (const entry of soul.entries) {
    for (const payload of Object.keys(entry.payloads).sort()) {
      const fields = entry.payloads[payload];
      p++;
      lines.push(`### P${p} \u2014 \`${entry.name}\` payload \`${payload}\` round-trip`);
      lines.push("");
      lines.push(
        `**Validates: Requirement ${plan.soulReq}** \u2014 for any weather-shaped input from the modern data source, every captured field of the \`${payload}\` payload survives the mapping and reaches the legacy \`${entry.name}\` callback: ${fields.map((k2) => `\`${k2}\``).join(", ")}.`
      );
      lines.push("");
      lines.push("```");
      lines.push(`fc.property(fc.record(fieldArbitraries), (data) => {`);
      lines.push(`  const payload = mapTo${capitalize(payload)}(data);`);
      lines.push(`  for (const field of ${JSON.stringify(fields)}) {`);
      lines.push("    expect(get(payload, field)).toBeDefined();");
      lines.push("  }");
      lines.push("});");
      lines.push("```");
      lines.push("");
    }
  }
  if (anyPayloadKey(soul, (k2) => /^alt\.(temp|high|low|unit)$/.test(k2) || k2 === "alt")) {
    p++;
    lines.push(`### P${p} \u2014 alternate-unit temperature conversion (\`getAltTemp\`)`);
    lines.push("");
    lines.push("The legacy source converts units with `getAltTemp`:");
    lines.push("");
    lines.push("- F \u2192 C: `Math.round((5.0/9.0)*(temp-32.0))`");
    lines.push("- C \u2192 F: `Math.round((9.0/5.0)*temp+32.0)`");
    lines.push("");
    lines.push("**Property:** for every temperature `t` and unit `u`:");
    lines.push("");
    lines.push("```");
    lines.push('fc.property(fc.integer(-100, 150), fc.constantFrom("f", "c"), (t, u) => {');
    lines.push("  const alt = getAltTemp(u, t);            // resurrected implementation");
    lines.push('  const legacy = u === "f"');
    lines.push("    ? Math.round((5.0/9.0)*(t-32.0))");
    lines.push("    : Math.round((9.0/5.0)*t+32.0);");
    lines.push("  expect(alt).toBe(legacy);");
    lines.push("  // round trip: converting twice returns the original (up to rounding)");
    lines.push('  expect(getAltTemp(u === "f" ? "c" : "f", alt)).toBeOneOf([t-1, t, t+1]);');
    lines.push("});");
    lines.push("```");
    lines.push("");
  }
  if (anyPayloadKey(soul, (k2) => k2.includes("heatindex"))) {
    p++;
    lines.push(`### P${p} \u2014 heat index formula (Rothfusz regression)`);
    lines.push("");
    lines.push(
      "The legacy source computes `weather.heatindex` with the Rothfusz regression when temp < 80 and humidity < 40, otherwise passes the temperature through."
    );
    lines.push("");
    lines.push("**Property:** the resurrected implementation returns exactly the legacy value for all inputs:");
    lines.push("");
    lines.push("```");
    lines.push("fc.property(fc.integer(-80, 120), fc.integer(0, 100), (temp, humidity) => {");
    lines.push("  const legacy = (temp < 80 && humidity < 40)");
    lines.push("    ? -42.379 + 2.04901523*temp + 10.14333127*humidity");
    lines.push("      - 0.22475541*temp*humidity - 6.83783e-3*temp*temp");
    lines.push("      - 5.481717e-2*humidity*humidity + 1.22874e-3*temp*temp*humidity");
    lines.push("      + 8.5282e-4*temp*humidity*humidity - 1.99e-6*temp*temp*humidity*humidity");
    lines.push("    : temp;");
    lines.push("  expect(heatIndex(temp, humidity)).toBeCloseTo(legacy, 6);");
    lines.push("});");
    lines.push("```");
    lines.push("");
  }
  if (anyPayloadKey(soul, (k2) => k2.includes("direction"))) {
    p++;
    lines.push(`### P${p} \u2014 16-point compass with 360\xB0 wraparound`);
    lines.push("");
    lines.push(
      'The legacy source maps degrees to a label via `compass[Math.round(direction / 22.5)]` over the 17-entry array `["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW","N"]` (the last `N` handles 360\xB0).'
    );
    lines.push("");
    lines.push("**Property:** for every direction `d` in `[0, 360)`, the resurrected mapping equals the legacy expression, including the wraparound at 360\xB0:");
    lines.push("");
    lines.push("```");
    lines.push("fc.property(fc.integer(0, 359), (d) => {");
    lines.push('  const compass = ["N","NNE","NE","ENE","E","ESE","SE","SSE",');
    lines.push('                   "S","SSW","SW","WSW","W","WNW","NW","NNW","N"];');
    lines.push("  expect(compassLabel(d)).toBe(compass[Math.round(d / 22.5)]);");
    lines.push("  expect(compassLabel(d)).toBe(compassLabel(d % 360));  // wraparound");
    lines.push("});");
    lines.push("```");
    lines.push("");
  }
  if (p === 0) {
    lines.push("_No soul payloads or numeric conversions were detected; add properties as the resurrection introduces logic._");
    lines.push("");
  }
  return normalise(lines);
}
function capitalize(s) {
  return s === "" ? s : s[0].toUpperCase() + s.slice(1);
}

// ../packages/core/src/exhume/renderTasks.ts
function designProperties(design) {
  const out = [];
  for (const line of design.split("\n")) {
    const m = /^### (P\d+) — (.+)$/.exec(line);
    if (m) out.push({ id: m[1], title: m[2] });
  }
  return out;
}
function renderTasks(autopsy, soul) {
  const plan = buildPlan(autopsy, soul);
  const props = designProperties(renderDesign(autopsy, soul));
  const lines = [];
  let n = 0;
  lines.push(`# Implementation Plan: ${autopsy.meta.name} Resurrection`);
  lines.push("");
  lines.push("Generated by Necromancer. Execute top to bottom; each task leaves the test suite green.");
  lines.push("");
  n++;
  lines.push(`- [ ] ${n}. Install the modern test harness`);
  lines.push('  - Add `package.json` scripts `test` (vitest run) and `dev`; devDependencies vitest, fast-check, jsdom; `"engines": { "node": ">=20" }`.');
  lines.push("  - One smoke test proves the harness runs on Node 20.");
  lines.push(`  - _Requirements: ${plan.platformReq}.1, ${plan.testsReq}.1_`);
  lines.push("");
  n++;
  lines.push(`- [ ] ${n}. Lock the soul with contract tests before changing anything`);
  let sub = 0;
  for (const entry of soul.entries) {
    sub++;
    lines.push(`  - [ ] ${n}.${sub} Test that \`${entry.name}\` (${entry.kind}) is still exposed and accepts options ${Object.keys(entry.options).sort().map((k2) => `\`${k2}\``).join(", ") || "(none)"} with their legacy defaults.`);
    lines.push(`    - _Requirements: ${plan.soulReq}.${sub}_`);
  }
  for (const p of props) {
    sub++;
    lines.push(`  - [ ] ${n}.${sub} Property test ${p.id}: ${p.title.replace(/`/g, "")}.`);
    lines.push(`    - _Requirements: ${plan.soulReq}, ${plan.testsReq}.1_`);
  }
  if (sub === 0) {
    lines.push("  - No public entry points were detected; write characterisation tests for the main behaviour first.");
    lines.push(`  - _Requirements: ${plan.soulReq}_`);
  }
  lines.push("");
  for (const g2 of plan.groups) {
    n++;
    const req = plan.cureReq.get(g2.ruleId);
    const files = [...new Set(g2.evidence.map((e) => e.file))].sort();
    lines.push(`- [ ] ${n}. Cure \`${g2.ruleId}\`: ${g2.title}`);
    lines.push(`  - Replace with ${g2.cure}.`);
    lines.push(`  - Touches: ${files.map((f) => `\`${f}\``).join(", ")} (${g2.evidence.length} occurrence(s)).`);
    lines.push("  - Soul contract tests stay green.");
    lines.push(`  - _Requirements: ${req}.1${g2.evidence.length > 1 ? `-${req}.${g2.evidence.length}` : ""}, ${plan.soulReq}_`);
    lines.push("");
  }
  n++;
  lines.push(`- [ ] ${n}. Modern build`);
  lines.push("  - Replace legacy task runners (Bower, Gulp 3, Grunt) with npm scripts and Vite; ship ES modules plus a UMD/IIFE build for existing script-tag users.");
  lines.push(`  - _Requirements: ${plan.platformReq}.1, ${plan.platformReq}.2_`);
  lines.push("");
  n++;
  lines.push(`- [ ] ${n}. Bring the demo page back to life`);
  lines.push("  - The demo loads only HTTPS assets from npm/Vite and shows the project working in a current browser.");
  lines.push(`  - _Requirements: ${plan.platformReq}.2, ${plan.platformReq}.3_`);
  lines.push("");
  n++;
  lines.push(`- [ ] ${n}. Document the resurrection`);
  lines.push("  - README: install, usage (unchanged public API), what changed under the hood, link to NECROMANCER.md.");
  lines.push(`  - _Requirements: ${plan.soulReq}_`);
  lines.push("");
  n++;
  lines.push(`- [ ] ${n}. Checkpoint \u2014 \`npm test\` passes, the soul-drift check reports \`alive\`, and no autopsy rule with severity fatal matches.`);
  lines.push(`  - _Requirements: ${plan.testsReq}.2_`);
  return normalise(lines);
}

// ../packages/core/src/exhume/renderSteering.ts
var GLYPH = { fatal: "\u271D", grave: "\u26A0", haunting: "~" };
function exts(files) {
  return [...new Set(files.map((f) => (/\.([a-z0-9]+)$/i.exec(f)?.[1] ?? "").toLowerCase()).filter(Boolean))].sort();
}
function renderProductSteering(autopsy, soul) {
  const m = autopsy.meta;
  const lines = [
    "---",
    "inclusion: always",
    "---",
    "",
    `# Product: ${m.name}`,
    "",
    autopsy.epitaph,
    "",
    m.description ? `What it does: ${m.description}` : "",
    m.url ? `Source: ${m.url}` : "",
    "",
    "## Goal of this workspace",
    "",
    "Resurrect the project so it installs, builds, tests and runs on today's platform **without breaking the people who used it**. The public contract is recorded in #[[file:necromancer.soul.json]] and summarised in the `soul` steering file.",
    "",
    "## Users to protect",
    "",
    ...soul.entries.map((e) => `- Callers of \`${e.name}\` (${e.kind}, defined in \`${e.file}\`).`),
    soul.entries.length === 0 ? "- No public entry points were detected; treat current observable behaviour as the contract." : "",
    "",
    "The full diagnosis is in #[[file:NECROMANCER.md]]."
  ];
  return normalise(lines.filter((l, i2, a) => !(l === "" && a[i2 - 1] === "")));
}
function renderTechSteering(autopsy) {
  const groups = groupFindings(autopsy.findings);
  const lines = [
    "---",
    "inclusion: always",
    "---",
    "",
    "# Tech rules for the resurrection",
    "",
    "- Node.js 20 LTS, npm, ES modules. No Bower, no Gulp 3, no Grunt, no Ruby/Compass.",
    "- Tests: Vitest + fast-check. Every correctness property in the resurrection design gets a property test.",
    "- HTTPS only. No JSONP. Use `fetch`.",
    "- Keep runtime dependencies minimal; prefer the platform.",
    "",
    "## Banned (each caused or hastened the death)",
    "",
    ...groups.map((g2) => `- \`${g2.ruleId}\` \u2014 ${g2.title}. Use instead: ${g2.cure}.`),
    groups.length === 0 ? "- Nothing banned: no findings." : ""
  ];
  return normalise(lines);
}
function renderStructureSteering(autopsy, files) {
  const top = [...new Set(files.map((f) => f.split("/")[0]))].sort();
  const lines = [
    "---",
    "inclusion: always",
    "---",
    "",
    "# Structure",
    "",
    "Top-level entries at time of death:",
    "",
    ...top.map((t) => `- \`${t}\``),
    "",
    `File types: ${exts(files).map((e) => `\`.${e}\``).join(", ") || "none"}.`,
    "",
    "Keep existing file names for public entry points so script-tag and require() users keep working. New source goes in `src/`, tests in `test/`."
  ];
  return normalise(lines);
}
function renderSoulSteering(soul) {
  const lines = [
    "---",
    "inclusion: always",
    "---",
    "",
    "# The soul (legacy public contract)",
    "",
    "These are promises the project made to its users. Do not remove or rename any of them unless a requirement explicitly says so. The soul-drift hook checks them on every save. Source of truth: #[[file:necromancer.soul.json]].",
    ""
  ];
  for (const e of soul.entries) {
    lines.push(`## \`${e.name}\` \u2014 ${e.kind} in \`${e.file}\``);
    lines.push("");
    const opts = Object.keys(e.options).sort();
    lines.push(`- Options: ${opts.map((k2) => `\`${k2}\` = \`${e.options[k2]}\``).join(", ") || "none"}`);
    for (const p of Object.keys(e.payloads).sort()) {
      lines.push(`- Payload \`${p}\`: ${e.payloads[p].map((k2) => `\`${k2}\``).join(", ")}`);
    }
    lines.push("");
  }
  if (soul.dom.classes.length || soul.dom.ids.length) {
    lines.push(`## DOM`);
    lines.push("");
    lines.push(`- Classes: ${soul.dom.classes.map((c) => `\`.${c}\``).join(", ") || "none"}`);
    lines.push(`- Ids: ${soul.dom.ids.map((i2) => `\`#${i2}\``).join(", ") || "none"}`);
  }
  if (soul.entries.length === 0 && !soul.dom.classes.length && !soul.dom.ids.length) {
    lines.push("No public contract was detected automatically. Describe it here by hand before changing behaviour.");
  }
  return normalise(lines);
}
var DRIFT_HOOK_PROMPT = "Call the necromancer `drift` MCP tool with target set to this workspace root. If status is alive, reply with one line. If drifting or relapsed, list each missing soul path or relapse with file:line and propose the smallest fix that restores the contract. Do not edit files unless asked.";
function renderDriftHook() {
  return `${JSON.stringify(
    {
      version: "v1",
      hooks: [
        {
          name: "Soul drift check",
          description: "Generated by Necromancer: re-checks the legacy public contract (the soul) whenever source changes.",
          trigger: "FileSave",
          matcher: "\\.(js|mjs|cjs|ts|html)$",
          action: { type: "agent", prompt: DRIFT_HOOK_PROMPT }
        }
      ]
    },
    null,
    2
  )}
`;
}
function findingLine(f) {
  return `| ${GLYPH[f.severity]} ${f.severity} | ${f.title} | \`${f.file}:${f.line}\` | \`${f.evidence.replace(/\|/g, "\\|").replace(/`/g, "'")}\` |`;
}
function renderDeathCertificate(autopsy, soul) {
  const c = autopsy.causeOfDeath;
  const filled = Math.round(autopsy.vitality / 10);
  const lines = [
    `# Death certificate: ${autopsy.meta.name}`,
    "",
    `> ${autopsy.epitaph}`,
    "",
    `**Cause of death:** ${c ? `${c.title} (\`${c.ruleId}\`)${c.diedOn ? `, ${c.diedOn}` : ""} \u2014 \`${c.file}:${c.line}\`` : "undetermined"}`,
    "",
    `**Vitality:** \`${"\u2593".repeat(filled)}${"\u2591".repeat(10 - filled)}\` ${autopsy.vitality}/100 \u2014 ${autopsy.counts.fatal} fatal, ${autopsy.counts.grave} grave, ${autopsy.counts.haunting} haunting`,
    autopsy.meta.lastCommit ? `
**Last sign of life:** ${autopsy.meta.lastCommit.slice(0, 10)}` : "",
    "",
    `**Soul:** ${soul.entries.length} entry point(s), ${soul.entries.reduce((n, e) => n + Object.keys(e.options).length, 0)} option(s), ${soul.entries.reduce((n, e) => n + Object.values(e.payloads).reduce((m, p) => m + p.length, 0), 0)} payload field(s) preserved.`,
    "",
    "## Findings",
    "",
    "| Severity | Finding | Where | Evidence |",
    "|---|---|---|---|",
    ...autopsy.findings.map(findingLine),
    autopsy.findings.length === 0 ? "| \u2014 | No findings. It may not be dead. | | |" : "",
    "",
    "## Next",
    "",
    "Open this folder in Kiro. The spec is in `.kiro/specs/resurrection/`; run its tasks top to bottom. The `soul-drift` hook will guard the contract while you work.",
    "",
    "_Exhumed by [Necromancer](https://github.com/GodlyDeveloper1/necromancer)._"
  ];
  return normalise(lines);
}

// ../packages/core/src/exhume/exhume.ts
var EXHUME_PATHS = {
  requirements: ".kiro/specs/resurrection/requirements.md",
  design: ".kiro/specs/resurrection/design.md",
  tasks: ".kiro/specs/resurrection/tasks.md",
  product: ".kiro/steering/product.md",
  tech: ".kiro/steering/tech.md",
  structure: ".kiro/steering/structure.md",
  soulSteering: ".kiro/steering/soul.md",
  hook: ".kiro/hooks/soul-drift.json",
  certificate: "NECROMANCER.md",
  soul: "necromancer.soul.json"
};
function exhume(autopsy, soul, files = []) {
  const out = /* @__PURE__ */ new Map();
  const sortedFiles = [...files].sort();
  out.set(EXHUME_PATHS.certificate, renderDeathCertificate(autopsy, soul));
  out.set(EXHUME_PATHS.hook, renderDriftHook());
  out.set(EXHUME_PATHS.design, renderDesign(autopsy, soul));
  out.set(EXHUME_PATHS.requirements, renderRequirements(autopsy, soul));
  out.set(EXHUME_PATHS.tasks, renderTasks(autopsy, soul));
  out.set(EXHUME_PATHS.product, renderProductSteering(autopsy, soul));
  out.set(EXHUME_PATHS.soulSteering, renderSoulSteering(soul));
  out.set(EXHUME_PATHS.structure, renderStructureSteering(autopsy, sortedFiles));
  out.set(EXHUME_PATHS.tech, renderTechSteering(autopsy));
  out.set(EXHUME_PATHS.soul, `${serialiseSoul(soul)}
`);
  return new Map([...out.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

// ../packages/core/src/target.ts
import { resolve } from "path";

// ../packages/core/src/io.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join as join2 } from "path";

// src/url.ts
var GITHUB_URL_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(\/tree\/[\w./-]+)?\/?$/;
function parseGitHubUrl2(input) {
  let s = input.trim();
  if (/^[\w.-]+\/[\w.-]+$/.test(s)) s = `https://github.com/${s}`;
  if (!GITHUB_URL_RE.test(s)) return null;
  const m = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/([\w./-]+?))?\/?$/.exec(s);
  if (!m) return null;
  const [, owner, repo, ref] = m;
  return { owner, repo, ...ref ? { ref } : {}, url: `https://github.com/${owner}/${repo}${ref ? `/tree/${ref}` : ""}` };
}

// api-src/autopsy.ts
var cache = /* @__PURE__ */ new Map();
var TTL = 60 * 60 * 1e3;
function send(res, status, body, cacheable = false) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (cacheable) res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}
function inputUrl(req) {
  const q = req.query?.url ?? req.query?.repo;
  if (typeof q === "string") return q;
  const b = req.body;
  if (b && typeof b === "object" && typeof b.url === "string") return b.url;
  if (typeof b === "string") {
    try {
      const parsed = JSON.parse(b);
      if (typeof parsed.url === "string") return parsed.url;
    } catch {
    }
  }
  return "";
}
async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return send(res, 204, "");
  }
  const ref = parseGitHubUrl2(inputUrl(req));
  if (!ref) return send(res, 400, { error: "Nothing buried here. Paste a public https://github.com/<owner>/<repo> URL." });
  const key = ref.url.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return send(res, 200, hit.body, true);
  try {
    const repo = await fromGitHub(ref.url);
    const autopsy = runAutopsy(repo);
    const soul = extractSoul(repo);
    const files = Object.fromEntries(exhume(autopsy, soul, [...repo.files.keys()]));
    const body = JSON.stringify({ repo: ref, autopsy, soul, files });
    cache.set(key, { at: Date.now(), body });
    return send(res, 200, body, true);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/limit/i.test(msg)) return send(res, 413, { error: `Too big to dig up: ${msg}` });
    if (/40[34]|not found|rate/i.test(msg)) return send(res, 404, { error: "Nothing buried here (repo not found, private, or GitHub is rate-limiting). Try again in a minute." });
    return send(res, 502, { error: `The crypt is busy: ${msg}` });
  }
}
export {
  handler as default
};
