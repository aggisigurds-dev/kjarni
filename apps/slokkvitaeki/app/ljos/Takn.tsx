// Einföld línutákn síðunnar. Þau bera aldrei merkingu ein og sér, textinn stendur alltaf við hliðina.
const SLODIR = {
  or: "M6 9.5l6 6 6-6",
  rada: "M12 3v18M3 12h18M12 3L9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5",
  fjarstyring: "M9 2.5h6a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 20V4A1.5 1.5 0 0 1 9 2.5zM12 6.5v2M12 13h.01M12 17h.01",
  slokkva: "M12 3v9M6.3 7a8 8 0 1 0 11.4 0",
  loka: "M6 6l12 12M18 6L6 18",
  litur: "M12 3.5c3.4 4 5.5 6.9 5.5 10a5.5 5.5 0 0 1-11 0c0-3.1 2.1-6 5.5-10z",
  plus: "M12 5v14M5 12h14",
} as const;

export function Takn({ n, className }: { n: keyof typeof SLODIR; className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={SLODIR[n]} />
    </svg>
  );
}
