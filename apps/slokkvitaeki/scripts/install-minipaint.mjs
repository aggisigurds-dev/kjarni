import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { download } from "./install-artcraft.mjs";

const release = "4.9.3";
const revision = "0ea34e899745ee7827b3137ce462c6e7eaf08807";
const expectedHash = "6782d30dd29cd406994e587390e07f443bb0740d9d77d46806d703fcc77e3ac6";
const root = fileURLToPath(new URL("../", import.meta.url));
const destination = path.join(root, "public/artcraft/minipaint", release);
const cache = path.join(root, ".next/cache/minipaint");
const archive = path.join(cache, revision + ".tar.gz");

function verifiedArchive() {
  return existsSync(archive) && createHash("sha256").update(readFileSync(archive)).digest("hex") === expectedHash;
}

mkdirSync(cache, { recursive: true });
if (!verifiedArchive()) {
  await download(`https://codeload.github.com/viliusle/miniPaint/tar.gz/${revision}`, archive);
}
if (!verifiedArchive()) throw new Error("miniPaint source checksum mismatch");

const staging = mkdtempSync(path.join(tmpdir(), "minipaint-"));
try {
  execFileSync("tar", ["-xzf", archive, "--strip-components=1", "-C", staging]);
  const assets = ["index.html", "dist", "images", "MIT-LICENSE.txt"];
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(destination, { recursive: true });
  for (const asset of assets) {
    cpSync(path.join(staging, asset), path.join(destination, asset), { recursive: true });
  }
} finally {
  rmSync(staging, { recursive: true, force: true });
}

console.log(`artcraft: miniPaint ${release} installed`);
