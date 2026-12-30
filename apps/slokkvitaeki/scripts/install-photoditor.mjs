import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { download } from "./install-artcraft.mjs";

const revision = "f14e67d2a809c64698f2f368a2dab44c29ebcea8";
const archiveHash = "f63f4dcfbd882de6df681a91ffac94045267fba883e94828a37580d6756fd45d";
const root = fileURLToPath(new URL("../", import.meta.url));
const cache = path.join(root, ".next/cache/photoditor-buddy");
const cachedBuild = path.join(cache, revision);
const destination = path.join(root, "public/artcraft/photoditor-buddy");

if (!existsSync(path.join(cachedBuild, "index.html"))) {
  const temp = mkdtempSync(path.join(tmpdir(), "photoditor-buddy-"));
  try {
    const archive = path.join(temp, "source.tar.gz");
    await download(`https://codeload.github.com/alwaysnelson/photoditor-buddy/tar.gz/${revision}`, archive);
    const hash = createHash("sha256").update(readFileSync(archive)).digest("hex");
    if (hash !== archiveHash) throw new Error("Photoditor Buddy source checksum mismatch");

    execFileSync("tar", ["-xzf", archive, "--strip-components=1", "-C", temp]);
    execFileSync("npm", ["ci", "--ignore-scripts", "--include=dev", "--no-audit", "--no-fund"], { cwd: temp, stdio: "inherit" });
    execFileSync("npm", ["run", "build", "--workspace=apps/web"], { cwd: temp, stdio: "inherit" });

    const output = path.join(temp, "apps/web/dist");
    cpSync(path.join(temp, "LICENSE"), path.join(output, "LICENSE"));
    mkdirSync(cache, { recursive: true });
    const staging = mkdtempSync(path.join(cache, "build-"));
    try {
      cpSync(output, staging, { recursive: true });
      renameSync(staging, cachedBuild);
    } finally {
      rmSync(staging, { recursive: true, force: true });
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

rmSync(destination, { recursive: true, force: true });
cpSync(cachedBuild, destination, { recursive: true });
console.log(`artcraft: Photoditor Buddy ${revision.slice(0, 7)} installed`);
