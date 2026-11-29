/*
 * Pre-commit repository guard: one branch (main), no secrets, no forbidden file
 * types, and size limits. Scans every tracked file plus untracked files that are
 * not ignored, so it also works before anything is staged.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const MAX_FILE_BYTES = 500 * 1024;
const MAX_REPO_BYTES = 10 * 1024 * 1024;
const MAX_PACK_BYTES = 8 * 1024 * 1024;

const FORBIDDEN_NAMES = [
  [/(^|\/)\.env($|\.)(?!example$)/, "environment file"],
  [/\.(pem|key|p12|pfx|keystore)$/i, "private key or certificate"],
  [
    /(^|\/)(node_modules|\.next|\.vercel|coverage|out|build|dist)\//,
    "generated directory",
  ],
  [
    /\.(png|jpe?g|gif|webp|bmp|mp4|mov|avi|mp3|wav|ttf|otf|woff2?)$/i,
    "image, media or font",
  ],
  [/\.(zip|tar|gz|tgz|rar|7z|csv|parquet|sqlite|db)$/i, "archive or dataset"],
];

const SECRET_PATTERNS = [
  [/AIza[0-9A-Za-z_-]{35}/, "Google API key"],
  [/sk-ant-[A-Za-z0-9_-]{20,}/, "Anthropic key"],
  [/\bsk-(proj-)?[A-Za-z0-9_-]{32,}/, "OpenAI-style key"],
  [
    /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/,
    "GitHub token",
  ],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key id"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key block"],
  [
    /\b(GEMINI_API_KEY|GOOGLE_API_KEY|ANTHROPIC_API_KEY|WAQI_API_TOKEN|OPENAQ_API_KEY)[ \t]*[=:][ \t]*["']?[A-Za-z0-9_-]{16,}/,
    "assigned API key or token",
  ],
  [
    /api\.waqi\.info\/[^\s"']*[?&]token=[A-Fa-f0-9]{20,}/,
    "WAQI token in a URL",
  ],
];

const problems = [];
const fail = (message) => problems.push(message);

function git(args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

const lines = (text) => text.split(/\r?\n/).filter(Boolean);
const nulList = (text) => text.split("\0").filter(Boolean);

/* Reports the file and the kind of secret, never the matched text. */
function scan(file, text, where) {
  for (const [pattern, label] of SECRET_PATTERNS) {
    if (pattern.test(text)) fail(`${label} found in ${file} (${where}).`);
  }
}

try {
  process.chdir(git(["rev-parse", "--show-toplevel"]).trim());

  const current = git(["branch", "--show-current"]).trim();
  if (current !== "main")
    fail(`Current branch is "${current}", expected "main".`);
  const refs = lines(
    git(["for-each-ref", "--format=%(refname)", "refs/heads", "refs/remotes"]),
  );
  for (const ref of refs) {
    if (!/^refs\/(heads\/main|remotes\/[^/]+\/(main|HEAD))$/.test(ref)) {
      fail(`Unexpected branch: ${ref}`);
    }
  }

  const files = nulList(
    git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"]),
  );
  const staged = new Set(
    nulList(
      git(["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"]),
    ),
  );

  let totalBytes = 0;
  for (const file of files) {
    for (const [pattern, label] of FORBIDDEN_NAMES) {
      if (pattern.test(file)) fail(`Forbidden ${label}: ${file}`);
    }

    /* The staged copy can differ from the working copy, so scan both. */
    if (staged.has(file)) scan(file, git(["show", `:${file}`]), "staged");

    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
    const { size } = fs.statSync(file);
    totalBytes += size;
    if (size > MAX_FILE_BYTES) fail(`File exceeds 500 KB: ${file}`);
    scan(file, fs.readFileSync(file, "utf8"), "working tree");
  }
  if (totalBytes > MAX_REPO_BYTES)
    fail("Repository files exceed 10 MB in total.");

  const counts = Object.fromEntries(
    lines(git(["count-objects", "-v"])).map((line) => line.split(": ")),
  );
  const storedBytes =
    (Number(counts.size) + Number(counts["size-pack"])) * 1024;
  if (storedBytes > MAX_PACK_BYTES)
    fail("Git object storage exceeds the 8 MB ceiling.");

  console.log(
    `Checked ${files.length} files (${(totalBytes / 1024).toFixed(0)} KB); ` +
      `git objects ${(storedBytes / 1024).toFixed(0)} KB. Git history is not scanned for secrets.`,
  );
} catch (error) {
  fail(
    `Repository check could not run: ${error instanceof Error ? error.message : "unknown"}`,
  );
}

for (const problem of problems) console.error(`FAIL: ${problem}`);
if (problems.length) process.exit(1);
console.log("Repository checks completed without a detected violation.");
