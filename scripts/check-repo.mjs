#!/usr/bin/env node
// AERIS repo guard. Node only, works on Windows. Run: npm run check:repo
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";

const MAX_FILE_BYTES = 500 * 1024; // any staged file
const LOCKFILE_MAX_BYTES = 1024 * 1024; // package-lock.json only (documented exception)
const MAX_GIT_BYTES = 8 * 1024 * 1024; // internal ceiling (hard limit is 10 MB)
const MAX_TRACKED_BYTES = 8 * 1024 * 1024;
const SCAN_MAX_BYTES = 2 * 1024 * 1024;

const failures = [];
const warnings = [];

function git(args, asBuffer = false) {
  return execFileSync("git", args, {
    encoding: asBuffer ? "buffer" : "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function fmt(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + " MB";
  return (bytes / 1024).toFixed(1) + " KB";
}

// Never use \s after "=": it would swallow a newline and read the next line as the value.
const PLACEHOLDER = /^(<|your|xxx|changeme|placeholder|\.\.\.|example)/i;
const SECRET_PATTERNS = [
  { name: "Anthropic key prefix", re: /sk-ant-[A-Za-z0-9_-]{10,}/g },
  {
    name: "ANTHROPIC_API_KEY assigned a value",
    re: /ANTHROPIC_API_KEY[ \t]*=[ \t]*["']?([^\s"'#]+)/g,
    placeholderAware: true,
  },
  {
    name: "WAQI_API_TOKEN assigned a long hex value",
    re: /WAQI_API_TOKEN[ \t]*=[ \t]*["']?[0-9a-fA-F]{20,}/g,
  },
];

function looksBinary(buf) {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

function isForbiddenName(path) {
  const base = path.split("/").pop() ?? path;
  if (base === ".env") return true;
  if (base.startsWith(".env.") && base !== ".env.example") return true;
  return /\.(pem|key|pfx|p12)$/i.test(base);
}

// 1. Must be a git repo
let staged = [];
try {
  staged = git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"])
    .split("\0")
    .filter(Boolean);
} catch {
  console.error("FAIL: not a git repository (or git is not installed). Run 'git init -b main' first.");
  process.exit(1);
}

// 2. Staged files
console.log(`Staged files (${staged.length}):`);
if (staged.length === 0) warnings.push("Nothing is staged. Run 'git add .' first.");

for (const file of staged) {
  let buf;
  try {
    buf = git(["show", `:${file}`], true);
  } catch {
    warnings.push(`Could not read staged content of ${file}`);
    continue;
  }
  console.log(`  ${file}  (${fmt(buf.length)})`);

  const limit = file === "package-lock.json" ? LOCKFILE_MAX_BYTES : MAX_FILE_BYTES;
  if (buf.length > limit) {
    failures.push(`${file} is ${fmt(buf.length)} (limit ${fmt(limit)})`);
  }
  if (isForbiddenName(file)) {
    failures.push(`${file} must not be committed (env/key/certificate file)`);
  }

  if (buf.length <= SCAN_MAX_BYTES && !looksBinary(buf)) {
    const text = buf.toString("utf8");
    for (const p of SECRET_PATTERNS) {
      for (const m of text.matchAll(p.re)) {
        if (p.placeholderAware) {
          const value = m[1] ?? "";
          if (value.length < 8 || PLACEHOLDER.test(value)) continue;
        }
        failures.push(`${file}: possible secret (${p.name})`);
        break;
      }
    }
  }
}

// 3. Total size of tracked files
try {
  const tracked = git(["ls-files", "-z"]).split("\0").filter(Boolean);
  let total = 0;
  for (const f of tracked) {
    try {
      total += statSync(f).size;
    } catch {
      /* deleted in working tree */
    }
  }
  console.log(`\nTracked files on disk: ${tracked.length}, total ${fmt(total)}`);
  if (total > MAX_TRACKED_BYTES) failures.push(`Tracked files total ${fmt(total)} (limit ${fmt(MAX_TRACKED_BYTES)})`);
} catch {
  warnings.push("Could not compute tracked file total.");
}

// 4. .git size
try {
  console.log("\ngit count-objects -vH:");
  console.log(git(["count-objects", "-vH"]).trimEnd());
  const raw = git(["count-objects", "-v"]);
  const kb = (key) => {
    const m = raw.match(new RegExp("^" + key + ":\\s*(\\d+)", "m"));
    return m ? Number(m[1]) : 0;
  };
  const gitBytes = (kb("size") + kb("size-pack")) * 1024;
  console.log(`Approx .git object size: ${fmt(gitBytes)}`);
  if (gitBytes > MAX_GIT_BYTES) failures.push(`.git is ${fmt(gitBytes)} (limit ${fmt(MAX_GIT_BYTES)})`);
} catch {
  warnings.push("Could not read git count-objects.");
}

// 5. Branches: exactly one, named main
try {
  const branches = git(["branch", "--list"])
    .split(/\r?\n/)
    .map((l) => l.replace(/^[*+\s]+/, "").trim())
    .filter(Boolean);
  const current = git(["branch", "--show-current"]).trim();
  console.log(`\nBranches: ${branches.length ? branches.join(", ") : "(none yet, no commits)"}; current: ${current || "(none)"}`);
  if (branches.length > 1) failures.push(`More than one branch exists: ${branches.join(", ")}. Only 'main' is allowed.`);
  if (current && current !== "main") failures.push(`Current branch is '${current}', expected 'main'.`);
} catch {
  warnings.push("Could not list branches.");
}

// Result
console.log("");
for (const w of warnings) console.log("WARN: " + w);
if (failures.length > 0) {
  for (const f of failures) console.error("FAIL: " + f);
  console.error(`\ncheck:repo FAILED (${failures.length} problem${failures.length === 1 ? "" : "s"}). Do not commit.`);
  process.exit(1);
}
console.log("check:repo PASSED. Staged content looks safe to commit.");