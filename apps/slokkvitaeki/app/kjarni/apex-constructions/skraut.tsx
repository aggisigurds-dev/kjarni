/** Bakgrunnur yfirlitsins: ísblá fjöll og skáli með krosslögðum vindskeiðum, sama form og oddurinn í merkinu. */
export function Landslag() {
  return (
    <svg viewBox="0 0 1200 360" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="axHiminn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dcebfd" /><stop offset="1" stopColor="#f7fbff" /></linearGradient>
        <linearGradient id="axFjall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c3d8f3" /><stop offset="1" stopColor="#e8f2fd" /></linearGradient>
        <linearGradient id="axVatn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfe1f7" /><stop offset="1" stopColor="#eaf3fd" /></linearGradient>
        <linearGradient id="axHvitt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" /><stop offset=".34" stopColor="#fff" stopOpacity=".92" /><stop offset=".62" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="1200" height="360" fill="url(#axHiminn)" />
      <path d="M380 270 520 150l54 42 92-104 74 82 52-46 96 98 70-58 130 126H380z" fill="url(#axFjall)" />
      <path d="m666 88 74 82-30-12-26 22-24-40-30 20zM520 150l54 42-26-4-20 18-14-26-20 12z" fill="#fff" opacity=".85" />
      <path d="M300 300 470 226l90 34 140-52 120 56 150-44 230 80v60H300z" fill="#b7cfee" opacity=".55" />
      <rect y="296" width="1200" height="64" fill="url(#axVatn)" />
      <g stroke="#8facd2" fill="none" strokeLinecap="round">
        <path d="m1010 306 74-128 74 128" strokeWidth="7" /><path d="m1072 158 24 40M1096 158l-24 40" strokeWidth="7" /><path d="M1072 158q-10-3-14 6M1096 158q10-3 14 6" strokeWidth="4" />
        <path d="M1032 306v-38h104v38M1070 306v-26a14 14 0 0 1 28 0v26" strokeWidth="4" />
      </g>
      <rect width="1200" height="360" fill="url(#axHvitt)" />
    </svg>
  );
}
