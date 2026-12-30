import type { Metadata } from "next";
import styles from "./myndritlar.module.css";

const editors = {
  facestudio: {
    name: "FaceStudio",
    detail: "Andlit, lagfæringar og andlitaskipti",
    url: "https://georgegach.github.io/facestudio/",
  },
  pikado: {
    name: "Pikado",
    detail: "Liquify, penslar og Freeze Mask",
    url: "https://pikado.koneb.me/",
  },
} as const;

export const metadata: Metadata = {
  title: "Myndritlar | ArtCraft",
  description: "Opnaðu FaceStudio og Pikado með upprunalegu viðmóti.",
};

export default async function ImageEditorsPage({ searchParams }: {
  searchParams: Promise<{ app?: string }>;
}) {
  const { app } = await searchParams;
  const selected = app === "pikado" ? "pikado" : "facestudio";
  const editor = editors[selected];

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <a href="/kjarni/artcraft">← ArtCraft</a>
        <nav aria-label="Myndritlar">
          {Object.entries(editors).map(([id, option]) => (
            <a key={id} href={`?app=${id}`} aria-current={selected === id ? "page" : undefined}>{option.name}</a>
          ))}
        </nav>
        <a href={editor.url} target="_blank" rel="noreferrer">Opna sér ↗</a>
      </header>
      <iframe
        className={styles.frame}
        title={editor.name + " — " + editor.detail}
        src={editor.url}
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-downloads allow-forms"
      />
    </main>
  );
}
