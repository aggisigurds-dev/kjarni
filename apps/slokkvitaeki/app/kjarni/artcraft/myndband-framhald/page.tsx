import MyndbandFramhaldClient from "./MyndbandFramhaldClient";

export const metadata = {
  title: "Myndband-framhald — Kjarni",
  description: "Teygja myndband með Wan 2.2 A14B út frá síðasta ramma (ekki ~1 MB hraðlíkanið).",
};

export default function Page() {
  return <MyndbandFramhaldClient />;
}
