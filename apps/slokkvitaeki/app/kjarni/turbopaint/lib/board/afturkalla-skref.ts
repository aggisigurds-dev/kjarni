// „Afturkalla" í skilaboðum tekur AÐEINS breytinguna sem skilaboðin segja frá. Sögumyndin sjálf er borin saman, ekki
// fjöldi skrefa: sagan er stytt í fasta lengd og þá stendur fjöldinn í stað þótt nýrri breyting sé komin ofan á.

import { useBoardStore } from "./store";

/** Kallað strax eftir breytinguna. Skilar falli sem tekur hana til baka, eða false hafi borðið breyst síðan. */
export function afturkallaSkref(): () => boolean {
  const mynd = useBoardStore.getState().past.at(-1);
  return () => {
    const st = useBoardStore.getState();
    if (!mynd || st.past.at(-1) !== mynd) return false;
    st.undo();
    return true;
  };
}
