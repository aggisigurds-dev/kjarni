"use client";

import type Konva from "konva";
import { memo, useEffect, useState } from "react";
import {
  Arrow,
  Ellipse,
  Group,
  Image as KonvaImage,
  Line,
  Rect,
  Text as KonvaText,
} from "react-konva";
import { getAssetUrl } from "../../lib/board/assets";
import { dashArray, formatLength, formatM2, formatMm, lineLength } from "../../lib/board/geometry";
import { isDrawnVisible } from "../../lib/board/layers";
import {
  listRooms,
  primaryRoomBoxId,
  roomCounterIndex,
  roomKeyOf,
  roomAreaPx,
} from "../../lib/board/rooms";
import { labelPoint, localCorners, rectAreaPx, rymisMalTexti } from "../../lib/board/room-polygon";
import { useMaelistikur } from "../../lib/board/maelistikur-stada";
import { snapPoint, useBoardStore } from "../../lib/board/store";
import { checkboxBadge, checkboxPaint, isCheckbox, tickPoints } from "../../lib/board/checkbox";
import type { BoardObject } from "../../lib/board/types";
import { merkiMyndar } from "../../lib/board/margar-haedir";
import { bladIBordi } from "../../lib/board/uttekt";
import { useUttektGogn } from "../../lib/board/uttekt-gogn";
import { liturMerkimida } from "../../lib/board/sjalftenging";
import { erVeggur } from "../../lib/board/veggja-leidretting";
import { merkiHlutar, rymstiStadur, type HusObj } from "../../lib/board/husgerd";
import { dempadOgagnsaei, erAthugasemd, synilegurVegglitur, useVeggjaSyn } from "../../lib/board/veggja-syn";
import { RymisStikur, stikurRymis } from "./RymisStikur";
import { SkarptPdfLag } from "./SkarptPdfLag";
import { SymbolNode } from "./SymbolNode";

function useAsset(assetId: string) {
  const [image, setImage] = useState<HTMLImageElement | undefined>();
  useEffect(() => {
    const url = getAssetUrl(assetId);
    if (!url) return;
    const img = new window.Image();
    img.onload = () => setImage(img);
    img.src = url;
    return () => {
      img.onload = null;
    };
  }, [assetId]);
  return image;
}

function FloorplanImage({ obj }: { obj: Extract<BoardObject, { type: "image" }> }) {
  const image = useAsset(obj.assetId);
  return (
    <>
      {/* ENGINN SKUGGI Á BLAÐINU (10.11.2026, Agnar: „fínstilltu allt, svo það sé ekki hökt“). Blaðið er í sama Konva-lagi og
          veggirnir, svo hver breyting á vegg endurteiknar það — og mjúkur skuggi (shadowBlur 18) á allt að 6000 px mynd var
          langdýrasti hluti hverrar teikningar: CPU-prófíll af drætti á veggenda sýndi 6,1 s í `restore` + 2,5 s í `drawImage`
          af 12 s (80 hreyfingar), 150 löng verk, versta 300 ms. Þunn rammalína afmarkar blaðið í staðinn. */}
      <KonvaImage perfectDrawEnabled={false}
        image={image}
        width={obj.width}
        height={obj.height}
        stroke="rgba(28,25,23,0.22)"
        strokeWidth={1}
        strokeScaleEnabled={false}
        shadowEnabled={false}
      />
      {/* Vigur-PDF: sýnilegi hlutinn teiknaður skarpt þegar þysjað er nær en myndin dugar (aðeins á skjánum). */}
      <SkarptPdfLag obj={obj} raster={image} />
    </>
  );
}

/** Úttektarteikning: blaðið utan við skurð hæðarinnar (húsið) dekkist lítillega — aðeins á skjánum (ui-only fer ekki í
 * útflutning) og myndin sjálf er ósnert, svo hnit merkja og veggja haldast. */
function SkurdarSkuggi({ obj }: { obj: Extract<BoardObject, { type: "image" }> }) {
  const t = obj.uttekt;
  const sk = t?.skurdur;
  if (!t || !sk || !(sk.w > 8) || !(sk.h > 8) || !(t.frumB > 0) || !(t.frumH > 0)) return null;
  // Skorin mynd („Croppa oft"): blaðið nær út fyrir hana — skurðurinn miðast við allt blaðið (sýndarblaðið).
  const blad = bladIBordi(obj, { b: t.frumB, h: t.frumH }, t.myndSkurdur);
  const kx = blad.width / t.frumB, ky = blad.height / t.frumH;
  const ox = blad.x - obj.x, oy = blad.y - obj.y;
  const x0 = Math.max(0, ox + sk.x * kx), y0 = Math.max(0, oy + sk.y * ky);
  const x1 = Math.min(obj.width, ox + (sk.x + sk.w) * kx), y1 = Math.min(obj.height, oy + (sk.y + sk.h) * ky);
  if (x1 <= x0 || y1 <= y0) return null;
  // Myndin croppuð (nánast) að skurði hæðarinnar: ekkert utan hússins að skyggja — örmjóar ræmur sýndust bara sem rammi.
  const tolX = obj.width * 0.03, tolY = obj.height * 0.03;
  if (x0 <= tolX && y0 <= tolY && obj.width - x1 <= tolX && obj.height - y1 <= tolY) return null;
  const fill = "rgba(28,25,23,0.16)";
  const reitir = [
    { x: 0, y: 0, width: obj.width, height: y0 },
    { x: 0, y: y1, width: obj.width, height: obj.height - y1 },
    { x: 0, y: y0, width: x0, height: y1 - y0 },
    { x: x1, y: y0, width: obj.width - x1, height: y1 - y0 },
  ].filter((r) => r.width > 0 && r.height > 0);
  return (
    <>
      {reitir.map((r, i) => (
        <Rect perfectDrawEnabled={false} key={i} {...r} fill={fill} listening={false} name="ui-only" />
      ))}
    </>
  );
}

/** Merkið á mynd („Croppa oft"): hæðin sem hlutinn er tengdur („2. hæð") eða „Hluti 2 · ótengdur". Fast í skjástærð,
 * efst til vinstri á myndinni — aðeins á skjánum (ui-only). */
function HaedarMerki({ obj }: { obj: Extract<BoardObject, { type: "image" }> }) {
  const scale = useBoardStore((s) => s.camera.scale);
  const gogn = useUttektGogn((s) => s.gogn);
  if (!obj.bladhluti) return null;
  const cid = obj.uttekt?.companyId ?? obj.bladhluti.companyId;
  const texti = merkiMyndar(obj, gogn && gogn.companyId === cid ? gogn.haedir : null);
  if (!texti) return null;
  const k = 1 / Math.max(scale, 0.01);
  const fs = 14 * k, pad = 6 * k;
  const breidd = (texti.length * 7.6 + 2 * 6) * k;
  const tengd = !!obj.uttekt;
  return (
    <Group x={8 * k} y={8 * k} listening={false} name="ui-only">
      <Rect perfectDrawEnabled={false} width={breidd} height={fs + 2 * pad} fill={tengd ? "#FE653F" : "#44403c"} opacity={0.95} cornerRadius={5 * k} />
      <KonvaText perfectDrawEnabled={false} x={pad} y={pad} text={texti} fontSize={fs} fontStyle="bold" fill="#ffffff" />
    </Group>
  );
}

/** Merkið á hlut hamsins „Hús og breytingar" (hæð undir og ofan á milliloft, flokkur veggjar, mál hurðar). Sér hluti með
 * eigin áskrift: textinn breytist þegar HÚSIÐ breytist þótt hluturinn sjálfur sé óbreyttur, og ObjectNode er minnisaður. */
function HusgerdMerki({ obj, pixelsPerMeter }: { obj: BoardObject; pixelsPerMeter: number | null }) {
  const texti = useBoardStore((s) => merkiHlutar(obj, (s.objects.find((o) => o.husgerd?.gerd === "hus" && o.type === "rect" && !o.hidden) as HusObj | undefined) ?? null, pixelsPerMeter));
  const utHlid = useBoardStore((s) => {
    if (obj.husgerd?.gerd !== "op" || (obj.type !== "line" && obj.type !== "polyline")) return -1;
    const h = s.objects.find((o) => o.husgerd?.gerd === "hus" && o.type === "rect" && !o.hidden);
    if (h?.type !== "rect") return -1;
    const p = obj.points, larett = Math.abs(p[2] - p[0]) >= Math.abs(p[3] - p[1]);
    return (larett ? obj.y + (p[1] + p[3]) / 2 > h.y + h.height / 2 : obj.x + (p[0] + p[2]) / 2 > h.x + h.width / 2) ? 1 : -1;
  });
  if (!texti || !pixelsPerMeter) return null;
  const linur = texti.split("\n");
  const lengst = Math.max(...linur.map((l) => l.length));
  let letur = Math.max(5, pixelsPerMeter * 0.95);
  let x = 0, y = 0, snuningur = 0;
  if (obj.type === "rect") {
    const m = obj.horn ? rymstiStadur(localCorners(obj)) : { x: obj.width / 2, y: obj.height / 2 };
    x = m.x;
    y = m.y;
    // Merkið víkur ekki út fyrir lítinn pall: letrið minnkar niður að helmingi.
    // Löng og mjó röð (rekkar) ber nafnið eftir lengdinni.
    const rod = obj.husgerd?.gerd === "hlutur" && obj.height > obj.width * 1.8;
    if (rod) snuningur = -90;
    const [b, h] = rod ? [obj.height, obj.width] : [obj.width, obj.height];
    if (!obj.horn) letur = Math.max(letur * 0.5, Math.min(letur, b / (lengst * 0.58), h / (linur.length * 1.25)));
  } else if (obj.type === "line" || obj.type === "polyline") {
    const p = obj.points;
    const dx = p[2] - p[0], dy = p[3] - p[1], lengd = Math.hypot(dx, dy) || 1;
    // Stuttir bútar og gönguhurðir bera ekki merki: þau lægju hvert ofan á öðru við horn hólfsins.
    if (obj.husgerd?.gerd === "op" ? lengd < 2 * pixelsPerMeter : lengd < lengst * letur * 0.62) return null;
    snuningur = Math.abs(dx) >= Math.abs(dy) ? 0 : -90;
    // Hurðir standa þétt á vegg: merkið er varla lengra en hurðin.
    if (obj.husgerd?.gerd === "op") letur = Math.min(letur, (lengd * 1.15) / (lengst * 0.56));
    // Mál hurðar stendur utan við húsið, svo það lendi ekki ofan á bílum og rýminu innan við hana.
    const ut = (letur * 0.65 + obj.strokeWidth) * utHlid;
    x = (p[0] + p[2]) / 2 + (snuningur ? ut : 0);
    y = (p[1] + p[3]) / 2 + (snuningur ? 0 : ut);
  }
  const breidd = letur * Math.max(10, lengst * 0.8);
  const haed = linur.length * letur * 1.15;
  return (
    <KonvaText perfectDrawEnabled={false}
      x={x}
      y={y}
      offsetX={breidd / 2}
      offsetY={haed / 2}
      rotation={snuningur}
      width={breidd}
      text={texti}
      fontSize={letur}
      lineHeight={1.15}
      fontStyle="bold"
      align="center"
      fill={(obj as { stroke?: string }).stroke ?? "#1c1917"}
      stroke="#ffffff"
      strokeWidth={letur * 0.22}
      fillAfterStrokeEnabled
      fontFamily="Inter, sans-serif"
      listening={false}
    />
  );
}

/** Minnisaður (11.11.2026): BoardCanvas endurteiknast við hverja breytingu á borðinu; án minnis fékk HVER hlutur nýja
 * meðhöndlara og react-konva merkti lag hans óhreint — líka blaðið (allt að 6000 px), sem var þá teiknað aftur við hverja
 * hreyfingu á vegg. Forsendan: `obj` heldur sömu tilvísun meðan hluturinn er óbreyttur (store.updateObjects) og
 * meðhöndlararnir eru stöðugir (BoardCanvas: fastirHondlarar). */
export const ObjectNode = memo(ObjectNodeImpl);

function ObjectNodeImpl({
  obj,
  isSelected = false,
  pixelsPerMeter,
  draggable,
  listening = draggable,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  onClick,
  onDblClick,
}: {
  obj: BoardObject;
  isSelected?: boolean;
  pixelsPerMeter: number | null;
  draggable: boolean;
  listening?: boolean;
  onDragStart?: (id: string) => void;
  onDragMove?: (id: string, x: number, y: number) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
  onTransformEnd: (id: string, node: { x: number; y: number; rotation: number; scaleX: number; scaleY: number; width?: number; height?: number }) => void;
  onClick: (id: string, shift: boolean) => void;
  onDblClick: (id: string) => void;
}) {
  const layers = useBoardStore((s) => s.layers);
  const symbolOpacity = useBoardStore((s) => s.symbolOpacity);
  // „Lita veggi" (F): veggir teiknaðir í skærum lit eftir tegund — aðeins sýn, geymdi liturinn breytist ekki.
  const litaVeggi = useVeggjaSyn((s) => s.lita);
  // Veggir-hamur: allt nema veggir dempað (aðeins sýn)
  const dempa = useVeggjaSyn((s) => s.dempa) && !erVeggur(obj) && !erAthugasemd(obj);
  const synaStikur = useMaelistikur((s) => s.synilegar) && obj.type === "rect" && Boolean(obj.isRoom && obj.horn);
  const selGlow = isSelected
    ? { shadowColor: "#FE653F", shadowBlur: 22, shadowOpacity: 0.85, shadowEnabled: true }
    : { shadowEnabled: false };

  const common = {
    id: obj.id,
    name: obj.id,
    x: obj.x,
    y: obj.y,
    rotation: obj.rotation,
    opacity: dempa ? dempadOgagnsaei(obj.opacity, obj.type === "image") : obj.opacity,
    ...selGlow,
    visible: isDrawnVisible(obj, layers),
    draggable,
    listening,
    // „Festa við grind": hluturinn smellur á sýnilegu grindina MEÐAN dregið
    // er (ekki bara við sleppingu). dragBoundFunc fær absolute/skjá-hnit.
    dragBoundFunc(pos: { x: number; y: number }) {
      const s = useBoardStore.getState();
      // Tákn festast ALDREI við grindina. Grindarbilið tvöfaldast eftir því sem
      // þysjað er út (effectiveGridGap heldur punktafjöldanum í skefjum), svo á
      // heilli hústeikningu var stökkið orðið margir metrar — ómögulegt að hitta
      // á vegg eða hurð. Veggir og form halda festingunni óbreyttri.
      if (!s.snap || obj.type === "symbol") return pos;
      const cam = s.camera;
      const sn = snapPoint((pos.x - cam.x) / cam.scale, (pos.y - cam.y) / cam.scale);
      return { x: sn.x * cam.scale + cam.x, y: sn.y * cam.scale + cam.y };
    },
    onClick: (e: { evt: MouseEvent; cancelBubble: boolean }) => {
      e.cancelBubble = true;
      onClick(obj.id, e.evt.shiftKey);
    },
    onTap: () => onClick(obj.id, false),
    onDblClick: () => onDblClick(obj.id),
    onDblTap: () => onDblClick(obj.id),
    onDragStart: () => onDragStart?.(obj.id),
    onDragMove: (e: { target: { x: () => number; y: () => number } }) =>
      onDragMove?.(obj.id, e.target.x(), e.target.y()),
    onDragEnd: (e: { target: { x: () => number; y: () => number } }) =>
      onDragEnd(obj.id, e.target.x(), e.target.y()),
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
      const node = e.target as Konva.Node;
      onTransformEnd(obj.id, {
        x: node.x(),
        y: node.y(),
        rotation: node.rotation(),
        scaleX: node.scaleX(),
        scaleY: node.scaleY(),
        width: node.width(),
        height: node.height(),
      });
      node.scaleX(1);
      node.scaleY(1);
    },
  };

  if (obj.type === "image") {
    return (
      <Group
        {...common}
        width={obj.width}
        height={obj.height}
        onMouseEnter={(e) => {
          if (!draggable) return;
          const container = e.target.getStage()?.container();
          if (container) container.style.cursor = "grab";
        }}
        onMouseLeave={(e) => {
          const container = e.target.getStage()?.container();
          if (container) container.style.cursor = "";
        }}
      >
        <FloorplanImage obj={obj} />
        <SkurdarSkuggi obj={obj} />
        <HaedarMerki obj={obj} />
      </Group>
    );
  }

  if (isCheckbox(obj)) {
    const paint = checkboxPaint(obj);
    const badge = checkboxBadge(obj.width, obj.height);
    const toggle = (e: { cancelBubble: boolean }) => {
      e.cancelBubble = true;
      useBoardStore.getState().toggleChecked(obj.id);
    };
    return (
      <Group {...common} width={obj.width} height={obj.height}>
        <Rect perfectDrawEnabled={false}
          width={obj.width}
          height={obj.height}
          fill={paint.fill}
          stroke={paint.stroke}
          strokeWidth={obj.strokeWidth}
          cornerRadius={obj.cornerRadius}
        />
        {/* Hakreiturinn í horninu — smellur hér hakar við án þess að velja/draga. */}
        <Group x={badge.x} y={badge.y} name="checkbox-badge" onClick={toggle} onTap={toggle}>
          <Rect perfectDrawEnabled={false}
            width={badge.size}
            height={badge.size}
            cornerRadius={Math.round(badge.size / 5)}
            fill={paint.badgeFill}
            stroke={paint.badgeStroke}
            strokeWidth={1.5}
          />
          <Line perfectDrawEnabled={false}
            points={tickPoints(badge.size)}
            stroke={paint.tick}
            strokeWidth={Math.max(2, badge.size / 8)}
            lineCap="round"
            lineJoin="round"
            listening={false}
          />
        </Group>
      </Group>
    );
  }

  if (obj.type === "rect") {
    const objects = useBoardStore.getState().objects;
    const room =
      obj.isRoom ? listRooms(objects).find((r) => r.ids.includes(obj.id)) : undefined;
    const isPrimary = room ? primaryRoomBoxId(objects, room.ids) === obj.id : true;
    const counter = room?.counted ? roomCounterIndex(objects, roomKeyOf(obj)) : null;
    // Gegnsær ferningur eða 🏠 rými á kvörðuðu borði sýnir b × h og m² —
    // litaðir venjulegir ferningar eru merking án mála.
    // "Frádráttur…" telst neikvætt; frátalin rými sýna "(frátalið)".
    const showDims =
      isPrimary &&
      (obj.fill === "transparent" || obj.isRoom) &&
      pixelsPerMeter &&
      pixelsPerMeter > 0;
    const negative = obj.name.startsWith("Frádráttur");
    const roomName =
      isPrimary && obj.isRoom && obj.name && obj.name !== "Rými" && obj.name !== "Ferningur"
        ? obj.name
        : "";
    const wM = showDims && pixelsPerMeter ? obj.width / pixelsPerMeter : 0;
    const hM = showDims && pixelsPerMeter ? obj.height / pixelsPerMeter : 0;
    // Flatarmál: allir hlutar rýmisins (kassar og fjölhyrningar), annars hluturinn sjálfur.
    const areaM2 =
      showDims && pixelsPerMeter
        ? (room ? roomAreaPx(objects, room.ids) : rectAreaPx(obj)) / (pixelsPerMeter * pixelsPerMeter)
        : 0;
    // Fjölhyrningsrými koma tugum saman úr veggjunum: letrið minnkar með litlum rýmum svo tölurnar renni ekki saman, og
    // breidd × lengd (eftir hliðunum sjálfum) stendur þar sem hún rúmast.
    const hornrymi = Boolean(obj.isRoom && obj.horn);
    const letur = hornrymi ? Math.max(7, Math.min(15, obj.width / 8, obj.height / 5)) : 15;
    const radius = (12 * letur) / 15;
    const merkibreidd = hornrymi ? 220 : 160;
    const mal = showDims && hornrymi && room?.ids.length === 1 && pixelsPerMeter ? rymisMalTexti(localCorners(obj), pixelsPerMeter) : "";
    const m2Texti = showDims ? `${negative ? "−" : ""}${formatM2(areaM2)}${obj.roomExcluded ? " (frátalið)" : ""}` : "";
    // Fjölhyrningsrými (verk ce22c08f): merkingin stendur inni í rýminu, ekki á miðri umgjörðinni (L-laga).
    const horn = obj.horn ? localCorners(obj) : null;
    const merki = horn ? labelPoint(horn) : null;
    const efstMerki = (linur: number) => (merki ? merki.y - linur * letur * 0.6 : 0);
    // Rými í einum hluta fær mælistikur milli veggjanna; rúmist þær ekki stendur breidd × lengd í merkingunni.
    // Númerið stendur þá vinstra megin við merkinguna svo hún taki sem minnsta hæð.
    const stikuletur = letur * 0.85;
    const stuttar = [roomName, m2Texti].filter(Boolean);
    const merkistexti = Math.max(0, ...stuttar.map((l) => l.length)) * letur * 0.58;
    const numer = counter != null ? radius * 2 + letur * 0.4 : 0;
    const stikur =
      synaStikur && showDims && merki && horn && pixelsPerMeter && room?.ids.length === 1
        ? stikurRymis(horn, areaM2, pixelsPerMeter, stikuletur, {
            x: merki.x - merkistexti / 2 - numer,
            y: efstMerki(stuttar.length) - letur * 0.3,
            b: merkistexti + numer,
            h: stuttar.length * letur + letur * 0.6,
          })
        : [];
    // Hlutir hamsins „Hús og breytingar" bera sitt eigið merki (HusgerdMerki), ekki mál kassans.
    const labelLines = obj.husgerd ? [] : [
      roomName,
      showDims && !obj.horn && !(room && room.ids.length > 1) ? `${formatMm(wM)} × ${formatMm(hM)} mm` : "",
      !stikur.length && mal.length * letur * 0.55 < obj.width ? mal : "",
      m2Texti,
    ].filter(Boolean);
    const merkiY = efstMerki(labelLines.length);
    const teljari = !merki
      ? { x: 8, y: 8 }
      : stikur.length
        ? { x: merki.x - merkistexti / 2 - numer, y: merkiY + letur / 2 - radius }
        : { x: merki.x - radius, y: merkiY - radius * 2 - 4 };
    return (
      <Group {...common}>
        {horn ? (
          <Line perfectDrawEnabled={false}
            points={horn}
            closed
            fill={obj.fill === "transparent" ? undefined : obj.fill}
            stroke={obj.stroke}
            strokeWidth={obj.strokeWidth}
            lineJoin="round"
          />
        ) : (
          <Rect perfectDrawEnabled={false}
            width={obj.width}
            height={obj.height}
            fill={obj.fill === "transparent" ? undefined : obj.fill}
            stroke={obj.stroke}
            strokeWidth={obj.strokeWidth}
            cornerRadius={obj.cornerRadius}
          />
        )}
        {counter != null && isPrimary ? (
          <>
            <Rect perfectDrawEnabled={false}
              x={teljari.x}
              y={teljari.y}
              width={radius * 2}
              height={radius * 2}
              cornerRadius={radius}
              fill={obj.stroke || "#FE653F"}
              listening={false}
            />
            <KonvaText perfectDrawEnabled={false}
              x={teljari.x}
              y={teljari.y + radius / 3}
              width={radius * 2}
              text={String(counter)}
              fontSize={(radius * 13) / 12}
              fontStyle="bold"
              align="center"
              fill="#ffffff"
              fontFamily="Inter, sans-serif"
              listening={false}
            />
          </>
        ) : null}
        {labelLines.length ? (
          <KonvaText perfectDrawEnabled={false}
            width={merki ? merkibreidd : Math.max(80, obj.width)}
            x={merki ? merki.x - merkibreidd / 2 : obj.width < 80 ? (obj.width - 80) / 2 : 0}
            y={merki ? merkiY : Math.max(counter != null ? 36 : 4, obj.height / 2 - labelLines.length * 9)}
            text={labelLines.join("\n")}
            fontSize={letur}
            fontStyle="bold"
            align="center"
            fill={negative ? "#dc2626" : obj.roomExcluded ? "#78716c" : obj.stroke}
            stroke="#ffffff"
            strokeWidth={3}
            fillAfterStrokeEnabled
            fontFamily="Inter, sans-serif"
            listening={false}
          />
        ) : null}
        {stikur.length && horn && pixelsPerMeter ? (
          <RymisStikur stikur={stikur} dilarAMetra={pixelsPerMeter} letur={stikuletur} rymiId={obj.id} horn={horn} />
        ) : null}
        {obj.husgerd ? <HusgerdMerki obj={obj} pixelsPerMeter={pixelsPerMeter} /> : null}
      </Group>
    );
  }

  if (obj.type === "ellipse") {
    return (
      <Group {...common} width={obj.width} height={obj.height}>
        <Ellipse perfectDrawEnabled={false}
          x={obj.width / 2}
          y={obj.height / 2}
          radiusX={Math.max(4, obj.width / 2)}
          radiusY={Math.max(4, obj.height / 2)}
          fill={obj.fill === "transparent" ? undefined : obj.fill}
          stroke={obj.stroke}
          strokeWidth={obj.strokeWidth}
        />
      </Group>
    );
  }

  if (
    obj.type === "line" ||
    obj.type === "polyline" ||
    obj.type === "pen" ||
    obj.type === "measure"
  ) {
    const length = obj.type === "measure" ? lineLength(obj.points) : 0;
    const vegglitur = litaVeggi && erVeggur(obj) ? synilegurVegglitur(obj.stroke, obj.veggTegund, true) : null;
    // STIGI (Agnar 05.11.2026: „stigakassinn verður einhver klessa"): stigi dreginn sem kassi er geymdur sem lína með þykkt kassans.
    // Ávalir endar teygðu hann út fyrir kassann og gerðu hann að klessu; flatir endar (butt) gefa nákvæmlega kassann, hálfgagnsær svo
    // teikningin sjáist í gegn, og smellisvæðið er kassinn sjálfur (ekki þrefalt) svo hann steli ekki smellum af veggjum í kring.
    const erStigi = obj.type === "polyline" && obj.veggTegund === "stigi";
    return (
      <Group {...common} shadowEnabled={erStigi ? false : common.shadowEnabled} opacity={erStigi ? Math.min(common.opacity, 0.55) : vegglitur ? 1 : common.opacity}>
        <Line perfectDrawEnabled={false}
          points={obj.points}
          stroke={vegglitur ?? obj.stroke}
          strokeWidth={obj.strokeWidth}
          lineCap={erStigi ? "butt" : "round"}
          lineJoin={erStigi ? "miter" : "round"}
          dash={dashArray(obj.dash, obj.strokeWidth)}
          hitStrokeWidth={erStigi ? obj.strokeWidth : Math.max(16, obj.strokeWidth * 3)}
        />
        {obj.type === "measure" ? (
          <KonvaText perfectDrawEnabled={false}
            x={(obj.points[0] + obj.points[obj.points.length - 2]) / 2}
            y={(obj.points[1] + obj.points[obj.points.length - 1]) / 2 - 18}
            text={formatLength(length, pixelsPerMeter, obj.meters ?? null)}
            fontSize={16}
            fontStyle="bold"
            fill={obj.stroke}
            stroke="#ffffff"
            strokeWidth={3}
            fillAfterStrokeEnabled
            fontFamily="Inter, sans-serif"
          />
        ) : null}
        {obj.husgerd ? <HusgerdMerki obj={obj} pixelsPerMeter={pixelsPerMeter} /> : null}
      </Group>
    );
  }

  if (obj.type === "arrow") {
    return (
      <Group {...common}>
        <Arrow perfectDrawEnabled={false}
          points={obj.points}
          stroke={obj.stroke}
          fill={obj.stroke}
          strokeWidth={obj.strokeWidth}
          pointerLength={14}
          pointerWidth={14}
          lineCap="round"
          lineJoin="round"
          dash={dashArray(obj.dash, obj.strokeWidth)}
          hitStrokeWidth={Math.max(16, obj.strokeWidth * 3)}
        />
      </Group>
    );
  }

  if (obj.type === "text") {
    return (
      <KonvaText perfectDrawEnabled={false}
        {...common}
        text={obj.text}
        fontSize={obj.fontSize}
        fill={obj.fill}
        width={obj.width}
        fontStyle={obj.fontStyle}
        align={obj.align}
        fontFamily="Inter, sans-serif"
        lineHeight={1.25}
      />
    );
  }

  if (obj.type === "sticky") {
    return (
      <Group {...common}>
        <Rect perfectDrawEnabled={false}
          width={obj.width}
          height={obj.height}
          fill={obj.fill}
          cornerRadius={4}
          shadowColor="rgba(28,25,23,0.22)"
          shadowBlur={10}
          shadowOffsetY={3}
        />
        <KonvaText perfectDrawEnabled={false}
          x={12}
          y={12}
          width={obj.width - 24}
          height={obj.height - 24}
          text={obj.text}
          fontSize={obj.fontSize}
          fill="#1c1917"
          fontFamily="Inter, sans-serif"
          lineHeight={1.3}
        />
      </Group>
    );
  }

  if (obj.type === "symbol") {
    return (
      <Group
        {...common}
        // Sameiginlega dofnunin margfaldast við ógegnsæi hlutarins sjálfs, svo
        // tákn sem var handdofnað verður aldrei skýrara en það var.
        opacity={(dempa ? dempadOgagnsaei(obj.opacity, false) : obj.opacity) * symbolOpacity}
        onTransformEnd={(e) => {
          const node = e.target as Konva.Node;
          const scale = (Math.abs(node.scaleX()) + Math.abs(node.scaleY())) / 2;
          const size = Math.max(24, obj.size * scale);
          node.scaleX(1);
          node.scaleY(1);
          onTransformEnd(obj.id, {
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
            scaleX: 1,
            scaleY: 1,
            width: size,
            height: size,
          });
        }}
      >
        <SymbolNode symbolId={obj.symbolId} size={obj.size} label={obj.label} litur={obj.uttektLitur} midiLitur={liturMerkimida(obj)} vantar={obj.uttektVantar} />
      </Group>
    );
  }

  return null;
}
