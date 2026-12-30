import { teikning } from "./beinagrindTeikning";
import type { Lidamot } from "./posuMatcher";

type Props = { lidir: Lidamot; staerd?: number; title?: string };

/** Smámynd pósu: beinagrind teiknuð úr liðamótunum. Engin ljósmynd kemur við sögu.
 * Liturinn erfist (currentColor); hægri hlið manneskjunnar er daufari svo dýptin sjáist. */
export default function Beinagrind({ lidir, staerd = 72, title }: Props) {
  const t = teikning(lidir, 100, 100);
  return (
    <svg
      viewBox="0 0 100 100"
      width={staerd}
      height={staerd}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ display: "block", flexShrink: 0 }}
    >
      <g stroke="currentColor" strokeWidth={5} strokeLinecap="round" fill="none">
        {t.strik.map((s, i) => (
          <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} opacity={s.hlid === "h" ? 0.45 : 1} />
        ))}
      </g>
      <circle cx={t.hofud.x} cy={t.hofud.y} r={t.hofud.r} fill="currentColor" />
    </svg>
  );
}
