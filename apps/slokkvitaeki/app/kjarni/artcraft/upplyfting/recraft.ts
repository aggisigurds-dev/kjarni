/** Recraft Crisp Upscale — recraft-ai/recraft-crisp-upscale á Replicate.
 *
 * Opinbert líkan, ódýrt (~$0,006), skerpir ALLA rammann án hallucinaðra
 * smáatriða. Ekkert stillanlegt — mynd inn, skarpari mynd út.
 */

export async function upscaleWithRecraft(image: string): Promise<Blob> {
  const res = await fetch("/api/upplyfting/recraft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image }),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = (JSON.parse(text) as { error?: string }).error || text;
    } catch {
      /* not JSON */
    }
    throw new Error(message || `Recraft Crisp mistókst (${res.status})`);
  }
  const data = JSON.parse(text) as { images: string[] };
  if (!data.images?.[0]) throw new Error("Recraft Crisp skilaði engri mynd");
  const imgRes = await fetch(data.images[0]);
  if (!imgRes.ok) throw new Error(`Gat ekki sótt mynd af Replicate (${imgRes.status})`);
  return imgRes.blob();
}
