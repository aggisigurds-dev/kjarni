/* Gögn Stjórnstöðvarinnar — deilt milli klassíska útlitsins og Ragnarök. */

export const kr = (n: number) => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " kr";
export const MOD_COUNT = 9;

export type GItem = { icon: string; nafn: string; desc?: string; tag: string; ready: boolean; href?: string };
export const GALLERY: { group: string; sub: string; items: GItem[] }[] = [
  {
    group: "Kerfi-einingar", sub: "Rekstrareiningar sem kveikt er á þrepaskipt í þjónustukerfinu",
    items: [
      { icon: "👥", nafn: "Viðskiptavinir", desc: "Viðskiptavinaskrá", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "🧯", nafn: "Búnaður", desc: "Tæki, staðsetning, raðnr.", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "📋", nafn: "Skoðanir", desc: "Skoðunardagatal", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "🛒", nafn: "Sala (POS)", desc: "Afgreiðsluborð", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "🔧", nafn: "Verkstæði", desc: "Verkbeiðnir", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "📥", nafn: "Afgreiðsla", desc: "Móttaka/afhending", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "🏢", nafn: "Fyrirtæki í þjónustu", desc: "Þjónustusamningar", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "🚚", nafn: "Útkeyrsla", desc: "Leiðir + kort", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "🚨", nafn: "Brunakerfi", desc: "Viðvörunarkerfi", tag: "Kerfi", ready: false },
      { icon: "💳", nafn: "Reikningar & kröfur", desc: "Payday/kröfuyfirlit", tag: "Kerfi", ready: false },
    ],
  },
  {
    group: "Vef-blokkir", sub: "Byggingareiningar fyrir síður í síðuritlinum",
    items: [
      { icon: "⛰️", nafn: "Hetja", desc: "Fyrirsögn + hnappur", tag: "Vefur", ready: true, href: "/draft" },
      { icon: "📝", nafn: "Texti", desc: "Textablokk", tag: "Vefur", ready: true, href: "/draft" },
      { icon: "🛍️", nafn: "Vörur", desc: "Vöruúrval", tag: "Vefur", ready: true, href: "/draft" },
      { icon: "🖼️", nafn: "Mynd", desc: "Stök mynd", tag: "Vefur", ready: true, href: "/draft" },
      { icon: "🎞️", nafn: "Myndasafn", desc: "Fleiri myndir", tag: "Vefur", ready: true, href: "/draft" },
      { icon: "❓", nafn: "Spurt & svarað", desc: "FAQ", tag: "Vefur", ready: true, href: "/draft" },
      { icon: "📣", nafn: "Ákall", desc: "Call-to-action", tag: "Vefur", ready: true, href: "/draft" },
      { icon: "✉️", nafn: "Form", desc: "Hafa samband", tag: "Vefur", ready: true, href: "/draft" },
    ],
  },
  {
    group: "Tól & tengingar", sub: "Eiginleikar og tengingar sem má kveikja á",
    items: [
      { icon: "🛒", nafn: "Vefverslun", desc: "Karfa + kassi", tag: "Vefur", ready: true, href: "/verslun" },
      { icon: "📊", nafn: "Vefmælingar", desc: "Vercel Analytics", tag: "Verkfæri", ready: true, href: "/stjorn" },
      { icon: "📈", nafn: "Meta Pixel", desc: "FB/IG auglýsingar", tag: "Verkfæri", ready: true, href: "/stjorn" },
      { icon: "💬", nafn: "Netspjall", desc: "Tawk.to", tag: "Verkfæri", ready: true, href: "/stjorn" },
      { icon: "🗺️", nafn: "Kort", desc: "Leaflet + OSM", tag: "Kerfi", ready: true, href: "/kerfi" },
      { icon: "🔔", nafn: "Tilkynningaborði", desc: "Borði efst", tag: "Vefur", ready: true, href: "/stjorn" },
      { icon: "✈️", nafn: "Borgarferðir", desc: "Flugleit og pakkar — Manchester, Glasgow", tag: "Tól", ready: true, href: "/borgarferdir" },
      { icon: "🗂️", nafn: "Skjalarinn", desc: "Skjöl · pdf · skrár", tag: "Tól", ready: true, href: "/skjalarinn" },
      { icon: "🧊", nafn: "3dwork", desc: "STL/mesh vinnustöð", tag: "Tól", ready: true, href: "/3dwork" },
      { icon: "🔖", nafn: "Marks", desc: "Whiteboard · möppur · covers", tag: "Tól", ready: true, href: "/marks" },
      { icon: "✎", nafn: "Prufusvæði", desc: "Blokkir · þemu · skikt", tag: "Tól", ready: true, href: "/draft" },
      { icon: "💡", nafn: "Ljós — Langamýri 22", desc: "Ljós, fjarstýringar og búnaður heima — IKEA, Hue og Luminus", tag: "Tól", ready: true, href: "/ljos" },
      { icon: "🎬", nafn: "Bíó", desc: "Plex-safnið — þættir sem fylgst er með, hvað vantar, nýir þættir og nýjar myndir", tag: "Tól", ready: true, href: "/bio" },
      { icon: "🖌️", nafn: "TurboPaint", desc: "Gólfplön — leita eftir heimilisfangi, svo teikning á borð", tag: "Tól", ready: true, href: "/kjarni/turbopaint" },
      { icon: "📷", nafn: "Myndvinnsla", desc: "Sleðar á líkama, andlit og húð — og pensill ofan á", tag: "Tól", ready: true, href: "/kjarni/myndvinnsla" },
      { icon: "🎨", nafn: "ArtCraft", desc: "Mynd- og myndbandatól, bakgrunnstól og einkastúdíó", tag: "Tól", ready: true, href: "/kjarni/artcraft" },
      { icon: "⚡", nafn: "Autogenerator", desc: "Fjarlægja bakgrunn og önnur sjálfvirk tól", tag: "Tól", ready: true, href: "/kjarni/artcraft/tol" },
      { icon: "🗂️", nafn: "OfficeCraft", desc: "Ritvinnsla, töflur, kynningar, PDF, CAD, viðmót, vektorar og hljóð", tag: "Tól", ready: true, href: "/kjarni/officecraft" },
      { icon: "📍", nafn: "Apex Ajour", desc: "Brunaþéttingar á verkstöðum — skráning, yfirsýn og skýrslur (í stað Ajour)", tag: "Tól", ready: true, href: "/kjarni/skraning" },
      { icon: "🪓", nafn: "Apex Constructions", desc: "Smíðaframkvæmdir: kostnaðaráætlun, efnislisti og verð hjá birgjum, reiknað úr teikningu", tag: "Tól", ready: true, href: "/kjarni/apex-constructions" },
      { icon: "🖍️", nafn: "Cool Drawings", desc: "Hvítt blað og litamyndir: pennar, krít, strokleður, málningarfata, litasuga og myndasafn", tag: "Tól", ready: true, href: "/cool-drawings" },
      { icon: "📱", nafn: "Sími → tölva", desc: "Claude + Desktop Commander, RustDesk-skjár", tag: "Tól", ready: true, href: "/kjarni/simi" },
      /* 10.12.2026 (Agnar: „mátt tengja þetta frekar inn á kjarna"): tvær síður Slökkvitækis sem enginn átti. */
      { icon: "🗄️", nafn: "Tækjasafn", desc: "Myndir af tækjum, skiltum og innréttingum fyrir teikningar", tag: "Tól", ready: true, href: "https://slokkvitaeki.netlify.app/img/safn/" },
      { icon: "🎵", nafn: "Tónlist", desc: "Spotify-mælaborð", tag: "Tól", ready: true, href: "https://slokkvitaeki.netlify.app/spotify/" },
      { icon: "💳", nafn: "Payday", desc: "Reikningar", tag: "Verkfæri", ready: false },
      { icon: "📘", nafn: "Facebook", desc: "Tenging", tag: "Verkfæri", ready: false },
    ],
  },
  {
    group: "ArtCraft", sub: "Opin uppspretta sköpunartól frá getartcraft.com/apps",
    items: [
      { icon: "🖼️", nafn: "PhotoCraft", desc: "Myndvinnsla — lög, grímur, PSD", tag: "Tól", ready: true, href: "/kjarni/artcraft/photocraft" },
      { icon: "🎬", nafn: "FilmCraft", desc: "Myndbandsvinnsla, litur og hljóð", tag: "Tól", ready: true, href: "/kjarni/artcraft/filmcraft" },
      { icon: "📷", nafn: "LightCraft", desc: "Myndasafn og RAW-framköllun", tag: "Tól", ready: true, href: "/kjarni/artcraft/lightcraft" },
      { icon: "✨", nafn: "EffectCraft", desc: "Hreyfimyndir og sjónbrellur", tag: "Tól", ready: true, href: "/kjarni/artcraft/effectcraft" },
      { icon: "📰", nafn: "DesignCraft", desc: "Síðuhönnun og umbrot", tag: "Tól", ready: true, href: "/kjarni/artcraft/designcraft" },
      { icon: "🔍", nafn: "Craft Anything", desc: "Vefskoðari + sækja heila borðtölvu-appið", tag: "Tól", ready: true, href: "/kjarni/artcraft/craft-anything" },
      { icon: "⚡", nafn: "Autogenerator", desc: "Sjálfvirk tól — bakgrunnur, hvítt, einkastúdíó", tag: "Tól", ready: true, href: "/kjarni/artcraft/tol" },
      { icon: "✂️", nafn: "Bakgrunnur", desc: "Fjarlægðu vegg, borð og skugga af vörumynd", tag: "Tól", ready: true, href: "/kjarni/artcraft/bakgrunnur" },
      { icon: "🔓", nafn: "Einkastúdíó", desc: "Staðbundið líkan — fullorðinsmyndefni, engin skýjasía", tag: "Tól", ready: true, href: "/kjarni/artcraft/studio" },
    ],
  },
  {
    group: "OfficeCraft", sub: "Skrifstofuforritin — opin uppspretta frá getartcraft.com/apps",
    items: [
      { icon: "📝", nafn: "WordCraft", desc: "Ritvinnsla og skjalahönnun", tag: "Tól", ready: true, href: "/kjarni/officecraft/wordcraft" },
      { icon: "📈", nafn: "GridCraft", desc: "Töflureiknir og gagnavinnsla", tag: "Tól", ready: true, href: "/kjarni/officecraft/gridcraft" },
      { icon: "📊", nafn: "DeckCraft", desc: "Glærukynningar", tag: "Tól", ready: true, href: "/kjarni/officecraft/deckcraft" },
      { icon: "📄", nafn: "PdfCraft", desc: "Lesa, sameina, kljúfa og læsa PDF", tag: "Tól", ready: true, href: "/kjarni/officecraft/pdfcraft" },
      { icon: "📐", nafn: "CADCraft", desc: "CAD-teikning og hönnun", tag: "Tól", ready: true, href: "/kjarni/officecraft/cadcraft" },
      { icon: "🖌️", nafn: "FigCraft", desc: "Viðmótshönnun og frumgerðir", tag: "Tól", ready: true, href: "/kjarni/officecraft/figcraft" },
      { icon: "✏️", nafn: "VectorCraft", desc: "Vektorteikning í Rust", tag: "Tól", ready: true, href: "/kjarni/officecraft/vectorcraft" },
      { icon: "🎚️", nafn: "SoundCraft", desc: "Upptaka, klipping og hljóðblöndun", tag: "Tól", ready: true, href: "/kjarni/officecraft/soundcraft" },
    ],
  },
];

export const QUICK_GROUPS: { title: string; items: { icon: string; label: string; href: string; ext?: boolean }[] }[] = [
  {
    title: "Kjarni",
    items: [
      { icon: "🏠", label: "Forsíða", href: "/" },
      { icon: "🎛️", label: "Stjórnborð", href: "/stjorn" },
      { icon: "🧩", label: "Kerfi", href: "/kerfi" },
      { icon: "🛒", label: "Verslun", href: "/verslun" },
      { icon: "✈️", label: "Borgarferðir", href: "/borgarferdir" },
      { icon: "🗂️", label: "Skjalarinn", href: "/skjalarinn" },
      { icon: "🧊", label: "3dwork", href: "/3dwork" },
      { icon: "🔖", label: "Marks", href: "/marks" },
      { icon: "✎", label: "Prufusvæði", href: "/draft" },
      { icon: "💡", label: "Ljós", href: "/ljos" },
      { icon: "🎬", label: "Bíó", href: "/bio" },
      { icon: "🖌️", label: "TurboPaint", href: "/kjarni/turbopaint" },
      { icon: "📷", label: "Myndvinnsla", href: "/kjarni/myndvinnsla" },
      { icon: "🎨", label: "ArtCraft", href: "/kjarni/artcraft" },
      { icon: "🔍", label: "Craft Anything", href: "/kjarni/artcraft/craft-anything" },
      { icon: "⚡", label: "Autogenerator", href: "/kjarni/artcraft/tol" },
      { icon: "✂️", label: "Bakgrunnur", href: "/kjarni/artcraft/bakgrunnur" },
      { icon: "🗂️", label: "OfficeCraft", href: "/kjarni/officecraft" },
      { icon: "📍", label: "Apex Ajour", href: "/kjarni/skraning" },
      { icon: "🪓", label: "Apex Constructions", href: "/kjarni/apex-constructions" },
      { icon: "📱", label: "Sími → tölva", href: "/kjarni/simi" },
    ],
  },
  /* 05.11.2026 (Agnar): Skráning + Yfirsýn þéttinga færð úr ArtCraft-hópnum undir Apex Ajour. */
  {
    title: "Apex Ajour",
    items: [
      { icon: "📍", label: "Skráning", href: "/kjarni/skraning" },
      { icon: "📊", label: "Yfirsýn þéttinga", href: "/kjarni/skraning/yfirsyn" },
      { icon: "🔎", label: "Greining", href: "/kjarni/skraning/greining" },
    ],
  },
  {
    title: "ArtCraft",
    items: [
      { icon: "🖼️", label: "PhotoCraft", href: "/kjarni/artcraft/photocraft" },
      { icon: "🎬", label: "FilmCraft", href: "/kjarni/artcraft/filmcraft" },
      { icon: "📷", label: "LightCraft", href: "/kjarni/artcraft/lightcraft" },
      { icon: "✨", label: "EffectCraft", href: "/kjarni/artcraft/effectcraft" },
      { icon: "📰", label: "DesignCraft", href: "/kjarni/artcraft/designcraft" },
      { icon: "🔍", label: "Craft Anything", href: "/kjarni/artcraft/craft-anything" },
      { icon: "⚡", label: "Autogenerator", href: "/kjarni/artcraft/tol" },
      { icon: "🔓", label: "Einkastúdíó", href: "/kjarni/artcraft/studio" },
    ],
  },
  /* 05.11.2026 (Agnar): skrifstofuforritin færð úr ArtCraft í OfficeCraft. */
  {
    title: "OfficeCraft",
    items: [
      { icon: "📝", label: "WordCraft", href: "/kjarni/officecraft/wordcraft" },
      { icon: "📈", label: "GridCraft", href: "/kjarni/officecraft/gridcraft" },
      { icon: "📊", label: "DeckCraft", href: "/kjarni/officecraft/deckcraft" },
      { icon: "📄", label: "PdfCraft", href: "/kjarni/officecraft/pdfcraft" },
      { icon: "📐", label: "CADCraft", href: "/kjarni/officecraft/cadcraft" },
      { icon: "🖌️", label: "FigCraft", href: "/kjarni/officecraft/figcraft" },
      { icon: "✏️", label: "VectorCraft", href: "/kjarni/officecraft/vectorcraft" },
      { icon: "🎚️", label: "SoundCraft", href: "/kjarni/officecraft/soundcraft" },
    ],
  },
  {
    title: "Öpp",
    items: [
      { icon: "🛠️", label: "Verkfæri", href: "https://verkfaeri.vercel.app", ext: true },
      { icon: "🗄️", label: "Tækjasafn", href: "https://slokkvitaeki.netlify.app/img/safn/", ext: true },
      { icon: "🎵", label: "Tónlist", href: "https://slokkvitaeki.netlify.app/spotify/", ext: true },
      { icon: "🧯", label: "Slökkvitæki", href: "https://slokkvitaeki.netlify.app", ext: true },
      { icon: "🔥", label: "Brunahólf", href: "https://brunaholf.netlify.app", ext: true },
    ],
  },
  {
    title: "Þróun",
    items: [
      { icon: "💻", label: "GitHub", href: "https://github.com/aggisigurds-dev/kjarni", ext: true },
      { icon: "▲", label: "Vercel", href: "https://vercel.com/kjarni", ext: true },
    ],
  },
];
export const CONNS: { icon: string; nafn: string; status: string; on: boolean; how: string; cta: string; href: string }[] = [
  { icon: "🌐", nafn: "Tengja lén", status: "Ekki tengt", on: false, how: "Bættu léninu þínu við verkefnið í Vercel og vísaðu DNS-færslu (CNAME) á cname.vercel-dns.com. Vefurinn birtist þá á þínu eigin léni.", cta: "Opna Vercel Domains", href: "https://vercel.com/kjarni/slokkvitaeki/settings/domains" },
  { icon: "💳", nafn: "Payday", status: "Ekki tengt", on: false, how: "Sæktu API Client ID + Secret í Payday (Stillingar → API) og límdu í Verkfæri. Þá má sækja reikninga og senda kröfur beint úr kerfinu.", cta: "Opna Payday", href: "https://att.payday.is" },
  { icon: "✉️", nafn: "Gmail", status: "Ekki tengt", on: false, how: "Tengdu Google-reikning gegnum OAuth til að lesa og senda tölvupóst úr kerfinu (t.d. fyrirspurnir og kröfur). Bætist við sem tól.", cta: "Google Cloud", href: "https://console.cloud.google.com" },
  { icon: "📘", nafn: "Facebook / Meta", status: "Pixel til", on: true, how: "Límdu Meta Pixel auðkenni í Verkfæri fyrir auglýsingamælingar. Full Facebook-síðutenging kemur í Þrep 3.", cta: "Opna Verkfæri", href: "/stjorn" },
];

