/** Hvaða útgáfu af Replicate-líkani á að keyra.
 *
 * Eini staðurinn í app/api sem má spyrja Replicate um nýjustu útgáfu.
 * Fest útgáfa kemur úr vélaskránni (`app/kjarni/artcraft/velar.ts`) og þá
 * fer ekkert kall til Replicate. Aðeins líkön sem standa ófest í skránni
 * (eða vantar í hana) fá nýjustu útgáfu sótta, eins og öll köll gerðu áður. */

import { festUtgafa } from "@/app/kjarni/artcraft/velar";

const REPLICATE_API = "https://api.replicate.com/v1";

export async function replicateUtgafa(token: string, eigandi: string, heiti: string): Promise<string> {
  const fest = festUtgafa(eigandi, heiti);
  if (fest) return fest;

  const res = await fetch(`${REPLICATE_API}/models/${eigandi}/${heiti}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Fann ekki ${eigandi}/${heiti} á Replicate (${res.status})`);
  const data = (await res.json()) as { latest_version?: { id?: string } };
  const id = data.latest_version?.id;
  if (!id) throw new Error(`Replicate skilaði engri útgáfu af ${eigandi}/${heiti}`);
  return id;
}
