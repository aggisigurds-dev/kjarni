import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, IBM_Plex_Mono } from "next/font/google";
import Script from "next/script";
import { Tools } from "./Tools";
import "./globals.css";

const sans = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  display: "swap",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Brunahólf Slökkvitæki ehf — Brunavarnir og þjónusta",
  description:
    "Við skoðum, þjónustum og seljum slökkvitæki og brunavarnabúnað — með fullum rekjanleika, QR-merkingum og þjónustu á vettvangi um allt land.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="is" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <Script id="kjarni-skin" strategy="beforeInteractive">
          {`try{var p=location.pathname||"";if(/\\/(kjarni|stjorn|bord|kerfi|skjalarinn|draft)(\\/|$)/.test(p)){var s=localStorage.getItem("kjarni_skin_v3")||"fenrir";if(p.indexOf("/kjarni/artcraft")===0)s="brunaholf";if(s==="fenrir"){s="ragnarok";document.documentElement.setAttribute("data-fenrir","")}document.documentElement.dataset.kjarniSkin=s;if(p.indexOf("/kjarni/turbopaint")<0&&p.indexOf("/kjarni/artcraft")<0&&p.indexOf("/kjarni/myndvinnsla")<0&&p.indexOf("/kjarni/skraning")<0&&p.indexOf("/kjarni/apex-constructions")<0&&p.indexOf("/bord")<0&&!/^\\/kjarni\\/?$/.test(p)&&Math.min(screen.width,screen.height)<850)document.documentElement.dataset.deskLock="1"}}catch(e){}`}
        </Script>
        {children}
        <Tools />
      </body>
    </html>
  );
}
