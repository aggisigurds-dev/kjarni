import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { brotliCompressSync, deflateSync, gzipSync } from "node:zlib";
import { leyfdIp, leyfdSlod, saekjaSidu, uppfletting, type Svar } from "./vefsokn";

test("innri og fráteknar IP-tölur eru hafnað, v4 og v6", () => {
  for (const ip of ["0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1", "127.9.9.9", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.0.0.1", "192.0.2.1", "192.168.1.1", "198.18.0.1", "198.19.255.1", "198.51.100.1", "203.0.113.9", "224.0.0.1", "240.0.0.1", "255.255.255.255",
    "::", "::1", "::ffff:10.0.0.1", "::ffff:7f00:1", "::ffff:8.8.8.8", "::127.0.0.1", "64:ff9b::a00:1", "fc00::1", "fd12:3456::1", "fe80::1", "fe80::1%eth0", "ff02::1", "2001::1", "2001:db8::1", "2002:7f00:1::", "3fff::1", "", "localhost", "1.2.3"]) assert.equal(leyfdIp(ip), false, ip);
  for (const ip of ["8.8.8.8", "172.15.0.1", "172.32.0.1", "100.128.0.1", "192.167.1.1", "2606:4700::1111", "2a00:1450:4001::1"]) assert.equal(leyfdIp(ip), true, ip);
});

test("slóð: aðeins https á 443, engin innskráning og engin IP-tala, sama hvernig hún er skrifuð", () => {
  const ma = (s: string) => leyfdSlod(new URL(s));
  for (const s of ["http://daemi.is/", "https://daemi.is:8443/", "https://a:b@daemi.is/", "https://a@daemi.is/", "https://127.0.0.1/", "https://2130706433/", "https://0x7f.1/", "https://[::1]/", "https://[::ffff:10.0.0.1]/", "https://8.8.8.8/", "https://localhost/", "ftp://daemi.is/", "file:///etc/passwd"]) assert.equal(ma(s), false, s);
  assert.ok(ma("https://daemi.is/vara?x=1"));
  assert.ok(ma("https://daemi.is:443/vara"));
});

test("uppfletting: ein innri tala nægir til að hafna, og bæði svarsniðin virka", async () => {
  const fl = (tolur: string[], all: boolean) => new Promise((res) => uppfletting((_h, o, cb) => { assert.equal(o.all, true); cb(null, tolur.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }))); })("daemi.is", { all }, (e, a, f) => res(e ? "hafnað" : [a, f])));
  assert.equal(await fl(["127.0.0.1"], false), "hafnað");
  assert.equal(await fl(["8.8.8.8", "10.0.0.1"], true), "hafnað");
  assert.equal(await fl([], true), "hafnað");
  assert.deepEqual(await fl(["8.8.8.8", "8.8.4.4"], false), ["8.8.8.8", 4]);
  assert.deepEqual(await fl(["8.8.8.8"], true), [[{ address: "8.8.8.8", family: 4 }], undefined]);
});

const svar = (bolur: Buffer | string, headers: Record<string, string> = {}, statusCode = 200): Svar => Object.assign(Readable.from([Buffer.from(bolur)]), { statusCode, headers: { "content-type": "text/html; charset=utf-8", ...headers } });
/** Gerviþjónn: svarar í röð og geymir slóðirnar sem var hringt í. */
function thjonn(...svor: Svar[]) {
  const koll: string[] = [];
  return { koll, kalla: async (u: URL) => { koll.push(u.href); return svor.shift()!; } };
}

test("framvísun er athuguð eins og fyrsti hlekkurinn, og mest þrjár eru eltar", async () => {
  const a = thjonn(svar("", { location: "/ny" }, 301), svar("<p>á", {}));
  assert.deepEqual(await saekjaSidu("https://daemi.is/gomul", a.kalla), { html: "<p>á", slod: "https://daemi.is/ny" });
  for (const til of ["http://daemi.is/", "https://127.0.0.1/", "https://[::1]/", "https://daemi.is:22/"]) {
    const b = thjonn(svar("", { location: til }, 302), svar("leynd"));
    await assert.rejects(saekjaSidu("https://daemi.is/", b.kalla), /ekki leyfð/);
    assert.equal(b.koll.length, 1, `aldrei hringt í ${til}`);
  }
  const c = thjonn(...Array.from({ length: 6 }, () => svar("", { location: "/x" }, 302)));
  await assert.rejects(saekjaSidu("https://daemi.is/", c.kalla), /framvísanir/);
  assert.equal(c.koll.length, 4);
});

test("þjöppun og stafasett lesin rétt, og annað en vefsíða er hafnað", async () => {
  const les = async (s: Svar) => (await saekjaSidu("https://daemi.is/", thjonn(s).kalla)).html;
  for (const [k, f] of [["gzip", gzipSync], ["br", brotliCompressSync], ["deflate", deflateSync]] as const) assert.equal(await les(svar(f(Buffer.from("þétt")), { "content-encoding": k })), "þétt");
  assert.equal(await les(svar(Buffer.from([0xfe, 0xe9]), { "content-type": "text/html; charset=iso-8859-1" })), "þé");
  await assert.rejects(les(svar("{}", { "content-type": "application/json" })), /ekki vefsíða/);
  await assert.rejects(les(svar("x", {}, 403)), /403/);
  await assert.rejects(les(svar("x", { "content-encoding": "zstd" })), /þjöppun/);
  await assert.rejects(les(svar("ekki gzip", { "content-encoding": "gzip" })));
});

test("aldrei meira en 3 MB eftir afþjöppun, þótt skráin sé lítil", async () => {
  const s = svar(gzipSync(Buffer.alloc(40 * 1024 * 1024, 97)), { "content-encoding": "gzip" });
  assert.equal((await saekjaSidu("https://daemi.is/", thjonn(s).kalla)).html.length, 3 * 1024 * 1024);
});
