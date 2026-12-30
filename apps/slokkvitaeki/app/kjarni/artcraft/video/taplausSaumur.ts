/** Taplaus saumur: skeytir mp4-bútum saman án þess að afkóða eða endurþjappa.
 *
 * Þjöppuðu rammarnir eru afritaðir bæti fyrir bæti í nýja mp4-skrá og aðeins
 * tímastimplarnir færðir, svo myndgæðin eru nákvæmlega þau sömu og í bútunum.
 * Krefst þess að allir bútar séu úr sama kóðara með sömu stillingar (sama
 * líkan, sama upplausn); annars er kastað villu og kallarinn getur fallið
 * aftur á upptökusauminn í frames.ts.
 *
 * Framan af bút er ekkert klippt: fyrsti rammi er lykilrammi sem rammarnir á
 * eftir byggja á. Aftan af bút má klippa (`outT`), en aðeins á ramma þar sem
 * engan vantar á undan; með B-römmum (Wan 2.2) rúnnast klippingin því niður um
 * mest einn ramma. Sjá klippipunktur.ts. */

import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  type EncodedPacket,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Input,
  Mp4OutputFormat,
  Output,
} from "mediabunny";
import { hreintForskeyti } from "./klippipunktur";

export type TaplausPartur = { blob: Blob; /** Bútnum lýkur hér (sek). Sleppt = til enda. */ outT?: number };

export class OsamstaedirButar extends Error {}

function samaLysing(a: VideoDecoderConfig, b: VideoDecoderConfig): boolean {
  if (a.codec !== b.codec || a.codedWidth !== b.codedWidth || a.codedHeight !== b.codedHeight) return false;
  const bytes = (d: VideoDecoderConfig["description"]): Uint8Array | null =>
    d == null ? null : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d);
  const x = bytes(a.description);
  const y = bytes(b.description);
  if (x === null || y === null) return x === y;
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

export async function taplausSaumur(
  partar: readonly TaplausPartur[],
  onProgress?: (fraction: number) => void,
): Promise<{ blob: Blob; mimeType: string; durationSec: number }> {
  if (partar.length === 0) throw new Error("Engar klippur");
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  let source: EncodedVideoPacketSource | null = null;
  let fyrstaLysing: VideoDecoderConfig | null = null;
  let offset = 0;

  for (let i = 0; i < partar.length; i++) {
    const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(partar[i].blob) });
    try {
      const track = await input.getPrimaryVideoTrack();
      const lysing = track ? await track.getDecoderConfig() : null;
      if (!track || !track.codec || !lysing) throw new OsamstaedirButar(`Bútur ${i + 1} er ekki myndband sem hægt er að skeyta.`);
      if (!source || !fyrstaLysing) {
        fyrstaLysing = lysing;
        source = new EncodedVideoPacketSource(track.codec);
        output.addVideoTrack(source);
        await output.start();
      } else if (!samaLysing(fyrstaLysing, lysing)) {
        throw new OsamstaedirButar(`Bútur ${i + 1} er þjappaður öðruvísi en sá fyrsti.`);
      }
      const byrjun = await track.getFirstTimestamp();
      const pakkar: EncodedPacket[] = [];
      for await (const packet of new EncodedPacketSink(track).packets()) pakkar.push(packet);
      const outT = partar[i].outT;
      const halda =
        outT == null || !Number.isFinite(outT)
          ? pakkar.length
          : hreintForskeyti(pakkar.map((p) => p.timestamp - byrjun), outT);
      if (halda === 0) throw new OsamstaedirButar(`Bútur ${i + 1} verður tómur ef klippt er þar.`);
      let endir = offset;
      for (let k = 0; k < halda; k++) {
        const timestamp = pakkar[k].timestamp - byrjun + offset;
        await source.add(pakkar[k].clone({ timestamp }), k === 0 && i === 0 ? { decoderConfig: lysing } : undefined);
        endir = Math.max(endir, timestamp + pakkar[k].duration);
      }
      offset = endir;
    } finally {
      input.dispose();
    }
    onProgress?.((i + 1) / partar.length);
  }

  await output.finalize();
  if (!target.buffer) throw new Error("Saumurinn skilaði engri skrá.");
  return { blob: new Blob([target.buffer], { type: "video/mp4" }), mimeType: "video/mp4", durationSec: offset };
}
