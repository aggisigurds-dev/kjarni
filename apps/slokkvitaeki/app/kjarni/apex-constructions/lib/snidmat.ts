// Sniðmát: efni, uppskriftir og verkliðir sem nýtt verk byrjar með. Allt hér er almennt; verð og mál húsa eru aldrei hér.
// Notandinn breytir eintakinu sínu í grunninum, ekki þessari skrá.
//
// HEIMILDIR. Magn á m² í gifsveggjum er úr „Norgips prosjekteringshåndbok, Vegger med stålstender" (veggflokkur 1, við
// 2,5 m hæð, án rýrnunar): skinnur 0,8 m, stoðir c/c 600 1,7 m, skrúfur 30 stk og spartl 0,8 kg (um 0,5 l) á m² veggjar með
// einu lagi hvorum megin, borði 2,0 m. Sama handbók: flestar brunaprófanir eru á 3 m háum veggjum og hærri veggir en 3,3 m
// þurfa mat brunahönnuðar; 120 mm grind með tveimur lögum hvorum megin nær 6,5 m; ull þarf festingu í hærri vegg en 3,5 m.
// Þekja málningar er af vörusíðum (grunnur 4–8, innimálning 7–9 m² á lítra). Vinnustundirnar eru tillaga og teljast ekki með
// fyrr en þær eru staðfestar.
import type { Efni, Eining, LidStada, Uppskrift, UppskriftLina } from "./gerdir";

const NORGIPS = "Magn: Norgips, Vegger med stålstender, flokkur 1";
const TILLAGA = "Tillaga, óstaðfest";

const e = (id: string, heiti: string, eining: Eining, flokkur: string, ath: string | null = null): Efni => ({ id, heiti, eining, flokkur, ath });
export const EFNI: Efni[] = [
  e("gips_eld15", "Eldvarnargifs 15 mm", "m2", "Plötur", "GKF / Type F"),
  e("gips_gkb13", "Gifsplata 13 mm", "m2", "Plötur"),
  e("gips_hard", "Harðgifs 12,5 mm", "m2", "Plötur"),
  e("golfplata_22", "Gólfplata 22 mm", "m2", "Plötur"),
  e("stod_c120", "Blikkstoð 120 mm", "m", "Grind", "Stoðin þarf að ná allri vegghæðinni"),
  e("skinna_u120", "Skinna 120 mm", "m", "Grind"),
  e("stod_c70", "Blikkstoð 70 mm", "m", "Grind"),
  e("skinna_u70", "Skinna 70 mm", "m", "Grind"),
  e("loftalisti", "Loftalisti úr blikki", "m", "Grind"),
  e("ull_100", "Steinull 95–100 mm", "m2", "Einangrun"),
  e("ull_70", "Steinull 70 mm", "m2", "Einangrun"),
  e("skrufa_25", "Gifsskrúfa 25 mm", "stk", "Festingar og frágangur"),
  e("skrufa_45", "Gifsskrúfa 45 mm", "stk", "Festingar og frágangur"),
  e("spartl", "Gifsspartl", "l", "Festingar og frágangur"),
  e("bordi", "Gifsborði", "m", "Festingar og frágangur"),
  e("eldkitti", "Eldvarnarkítti", "l", "Festingar og frágangur"),
  e("grunnur", "Grunnur á veggi", "l", "Málning"),
  e("malning", "Innimálning", "l", "Málning"),
  e("parket", "Harðparket", "m2", "Gólfefni"),
  e("vinyl", "Vínylparket", "m2", "Gólfefni"),
  e("undirlag", "Undirlag undir parket", "m2", "Gólfefni"),
  e("flisar", "Gólfflísar 60 × 60", "m2", "Gólfefni"),
  e("flisalim", "Flísalím", "kg", "Gólfefni"),
  e("fuga", "Flísafúga", "kg", "Gólfefni"),
  e("golflisti", "Gólflisti", "m", "Gólfefni"),
  e("kerfisloft_plata", "Kerfisloftsplata 60 × 60", "m2", "Kerfisloft"),
  e("t_adal", "Aðalprófíll í kerfisloft", "m", "Kerfisloft"),
  e("t_thver120", "Þverprófíll 120 cm", "m", "Kerfisloft"),
  e("t_thver60", "Þverprófíll 60 cm", "m", "Kerfisloft"),
  e("vegglisti", "Vegglisti í kerfisloft", "m", "Kerfisloft"),
  e("innihurd", "Innihurð með karmi", "stk", "Hurðir og gler"),
  e("gonguhurd", "Gönguhurð í útvegg", "stk", "Hurðir og gler"),
  e("innkeyrsluhurd", "Innkeyrsluhurð", "stk", "Hurðir og gler"),
  e("gler_front", "Glerfrontur með hurð", "m2", "Hurðir og gler", "Verð fæst með tilboði glerverksmiðju"),
  e("gler_inn", "Gler í innivegg", "m2", "Hurðir og gler", "Öryggisgler með ramma"),
];

const r = (efni_id: string, magn: number, rymun = 10): UppskriftLina => ({ efni_id, magn, rymun });
const u = (id: string, heiti: string, eining: Eining, linur: UppskriftLina[], klst_tillaga: number | null, a: Partial<Uppskrift> = {}): Uppskrift => ({
  id, heiti, eining, linur, klst: null, klst_tillaga, klst_heimild: klst_tillaga == null ? null : TILLAGA, heimild: null, stadfest: true, ath: null, ...a,
});
/** Grunnur (6 m² á lítra) og tvær umferðir af málningu (8 m² á lítra). */
const malad = (hlidar: number): UppskriftLina[] => [r("grunnur", Math.round((hlidar / 6) * 100) / 100), r("malning", (2 * hlidar) / 8)];
const EI90 = "Óstaðfest sem EI 90. Vottað kerfi eða samþykki brunahönnuðar þarf við raunhæð veggjarins.";

export const UPPSKRIFTIR: Uppskrift[] = [
  u("auka_eld15", "Ein eldvarnarplata 15 mm utan á vegg", "m2", [r("gips_eld15", 1), r("skrufa_45", 15), r("spartl", 0.25), r("bordi", 1)], 0.35, { stadfest: false, heimild: `${NORGIPS}, helmingur (ein hlið)`, ath: `${EI90} Næst skjalfestu: 13 mm venjulegt og 15 mm eldvarnargifs hvorum megin á stálgrind fylltri af steinull er EI 90 upp í 5 m (Norgips W112). Skrúfulengdin fer eftir klæðningunni sem er fyrir.` }),
  u("auka_gkb13", "Ein venjuleg gifsplata 13 mm utan á vegg", "m2", [r("gips_gkb13", 1), r("skrufa_45", 15), r("spartl", 0.25), r("bordi", 1)], 0.35, { stadfest: false, heimild: `${NORGIPS}, helmingur (ein hlið)`, ath: "Dugar ekki sem EI 90 á einfaldri grind: Knauf (W113) gefur þremur venjulegum plötum hvorum megin aðeins F30. EI 90 með þremur venjulegum er skjalfest á tvöfaldri grind með ull (Norgips W115, Gyproc ER) og hæst um 4 m án hönnuðar." }),
  u("nyr_ei90", "Nýr hár veggur: 2 × 15 mm eldvarnargifs hvorum megin, 120 mm stálgrind, steinull", "m2", [r("gips_eld15", 4), r("stod_c120", 1.7), r("skinna_u120", 0.8, 5), r("ull_100", 1, 5), r("skrufa_25", 30), r("skrufa_45", 30), r("spartl", 0.5), r("bordi", 2)], 1.6, { stadfest: false, heimild: `${NORGIPS}, plötur og skrúfur í tveimur lögum`, ath: `${EI90} Knauf (W112) gefur 2 × 12,5 mm eldvarnargifsi hvorum megin F90 upp í 7 m á 100 mm grind eða breiðari. Festa þarf ullina í hærri vegg en 3,5 m.` }),
  u("nyr_ei90_bl", "Nýr hár veggur: 13 mm venjulegt og 15 mm eldvarnargifs hvorum megin, 120 mm stálgrind, steinull", "m2", [r("gips_gkb13", 2), r("gips_eld15", 2), r("stod_c120", 1.7), r("skinna_u120", 0.8, 5), r("ull_100", 1, 5), r("skrufa_25", 30), r("skrufa_45", 30), r("spartl", 0.5), r("bordi", 2)], 1.6, { stadfest: false, heimild: `${NORGIPS}, plötur og skrúfur í tveimur lögum`, ath: `${EI90} Norgips (W112) gefur þessari uppbyggingu EI 90 upp í 5 m, með grindina fyllta af steinull. Í hærri vegg þarf brunahönnuður að samþykkja hana. Eldvarnarplatan er utar.` }),
  u("nyr_ei90_1", "Nýr hár veggur: 1 × 15 mm eldvarnargifs hvorum megin, 120 mm stálgrind, steinull", "m2", [r("gips_eld15", 2), r("stod_c120", 1.7), r("skinna_u120", 0.8, 5), r("ull_100", 1, 5), r("skrufa_25", 30), r("spartl", 0.5), r("bordi", 2)], 1.2, { stadfest: false, heimild: NORGIPS, ath: `${EI90} Eitt lag hvorum megin nær sjaldan 90 mínútum.` }),
  u("brunathetting", "Eldvarnarkítti við gólf og þak, báðar hliðar", "m", [r("eldkitti", 0.4)], 0.2, { heimild: "Fjórar fúgur, 10 × 10 mm" }),
  u("thak_2x15", "2 × 15 mm eldvarnargifs neðan á þak á blikklistum", "m2", [r("gips_eld15", 2), r("loftalisti", 2.5), r("skrufa_25", 15), r("skrufa_45", 15), r("spartl", 0.25), r("bordi", 1)], 0.9, { stadfest: false, heimild: "Listar c/c 400", ath: "Óstaðfest. Brunahönnuður ákveður breidd og uppbyggingu." }),
  u("loft_golf", "Gólfplata 22 mm og gifs neðan á", "m2", [r("golfplata_22", 1), r("gips_gkb13", 1), r("loftalisti", 2.5), r("skrufa_25", 15), r("spartl", 0.25), r("bordi", 1)], 0.9, { stadfest: false, heimild: "Listar c/c 400", ath: "Burðurinn er sér liður og bíður hönnuðar." }),
  u("lettur_veggur", "Léttur veggur: 13 mm gifs hvorum megin, stálgrind, steinull, málað", "m2", [r("gips_gkb13", 2), r("stod_c70", 1.7), r("skinna_u70", 0.8, 5), r("ull_70", 1, 5), r("skrufa_25", 30), r("spartl", 0.5), r("bordi", 2), ...malad(2)], 1.4, { heimild: `${NORGIPS}. Grunnur og tvær umferðir af málningu` }),
  u("lettur_veggur_hard", "Léttur veggur: harðgifs hvorum megin, stálgrind, steinull, málað", "m2", [r("gips_hard", 2), r("stod_c70", 1.7), r("skinna_u70", 0.8, 5), r("ull_70", 1, 5), r("skrufa_25", 30), r("spartl", 0.5), r("bordi", 2), ...malad(2)], 1.5, { heimild: `${NORGIPS}. Grunnur og tvær umferðir af málningu` }),
  u("gifsloft", "Gifsloft á blikklistum, málað", "m2", [r("gips_gkb13", 1), r("loftalisti", 2.5), r("skrufa_25", 15), r("spartl", 0.25), r("bordi", 1), ...malad(1)], 1.0, { heimild: "Listar c/c 400", ath: "Upphengjur eða grind yfir loftinu eru ekki taldar." }),
  u("kerfisloft", "Kerfisloft 60 × 60", "m2", [r("kerfisloft_plata", 1), r("t_adal", 0.84), r("t_thver120", 1.67), r("t_thver60", 0.84), r("vegglisti", 0.6)], 0.5, { heimild: "Rúðunet 60 × 60: aðalprófíll á 120 cm bili", ath: "Upphengjur eru ekki taldar." }),
  u("parket", "Harðparket á undirlagi", "m2", [r("parket", 1), r("undirlag", 1, 5)], 0.25),
  u("vinyl", "Vínylparket", "m2", [r("vinyl", 1)], 0.25, { ath: "Gólfið þarf að vera slétt. Flotun er ekki talin." }),
  u("flisar", "Flísar 60 × 60, límdar og fúgaðar", "m2", [r("flisar", 1), r("flisalim", 3), r("fuga", 0.33)], 0.9, { heimild: "Lím 3 kg og fúga 0,33 kg á m², af vörusíðum" }),
  u("golflisti", "Gólflistar", "m", [r("golflisti", 1)], 0.1),
  u("innihurd", "Innihurð með karmi", "stk", [r("innihurd", 1, 0)], 3),
  u("gonguhurd", "Gönguhurð í útvegg", "stk", [r("gonguhurd", 1, 0)], 5),
  u("innkeyrsluhurd", "Innkeyrsluhurð með braut og mótor", "stk", [r("innkeyrsluhurd", 1, 0)], 16),
  u("gler_front", "Glerfrontur með hurð", "m2", [r("gler_front", 1, 0)], null, { ath: "Uppsetning er oftast innifalin í tilboði glerverksmiðju." }),
  u("gler_inn", "Gler í innivegg", "m2", [r("gler_inn", 1, 0)], 0.8),
];

export interface LidSnid {
  lykill: string | null;
  hluti: string;
  heiti: string;
  eining: Eining;
  uppskrift_id: string | null;
  valkostir?: string[];
  stada?: LidStada;
  ath?: string;
}
const l = (lykill: string | null, hluti: string, heiti: string, eining: Eining, uppskrift_id: string | null, a: Partial<LidSnid> = {}): LidSnid => ({ lykill, hluti, heiti, eining, uppskrift_id, ...a });
const herbergi = (k: "afgreidsla" | "kaffistofa", hluti: string): LidSnid[] => [
  l(`${k}.veggir.m2`, hluti, "Veggir", "m2", "lettur_veggur", { valkostir: ["lettur_veggur", "lettur_veggur_hard"] }),
  l(`${k}.loft.m2`, hluti, "Loft", "m2", "gifsloft", { valkostir: ["gifsloft", "kerfisloft"] }),
  l(`${k}.golf.m2`, hluti, "Gólf", "m2", "parket", { valkostir: ["parket", "vinyl", "flisar"] }),
  l(`${k}.golflistar.m`, hluti, "Gólflistar", "m", "golflisti"),
  l(`${k}.gler_front.m2`, hluti, "Glerfrontur að götu", "m2", "gler_front"),
  l(`${k}.gler_inn.m2`, hluti, "Gler inn á verkstæðið", "m2", "gler_inn"),
  l(`${k}.dyr`, hluti, "Innihurð", "stk", "innihurd"),
];

/** Verkliðirnir í þeirri röð sem þeir birtast. Liður fer aðeins inn í verk ef teikningin gefur magn á lykilinn hans. */
export const LIDIR: LidSnid[] = [
  l("brunaveggir.eldri.hlidar", "Brunaveggir", "Aukaplata á eldri veggi, báðar hliðar", "m2", "auka_eld15", { valkostir: ["auka_eld15", "auka_gkb13"] }),
  l("brunaveggir.nyir.m2", "Brunaveggir", "Nýir brunaveggir", "m2", "nyr_ei90", { valkostir: ["nyr_ei90", "nyr_ei90_bl", "nyr_ei90_1"] }),
  l("brunaveggir.nyir.m", "Brunaveggir", "Brunaþétting við nýja veggi", "m", "brunathetting"),
  l("brunaveggir.eldri.m", "Brunaveggir", "Brunaþétting við eldri veggi", "m", "brunathetting", { stada: "bidur", ath: "bíður brunahönnuðar" }),
  l("brunaveggir.op", "Brunaveggir", "Hurðir í brunaveggjum", "stk", null, { stada: "bidur", ath: "bíður brunahönnuðar" }),
  l("thak.nyir.m2", "Brunaveggir", "Klæðning neðan á þak við nýja veggi", "m2", "thak_2x15"),
  l("thak.eldri.m2", "Brunaveggir", "Klæðning neðan á þak við eldri veggi", "m2", "thak_2x15"),
  l("milliloft.nytt.m2", "Milliloft", "Gólf og klæðning", "m2", "loft_golf"),
  l("milliloft.nytt.m2", "Milliloft", "Burður: bitar og súlur", "m2", null, { stada: "bidur", ath: "bíður burðarvirkishönnuðar" }),
  l(null, "Milliloft", "Stigi og handrið", "heild", null, { stada: "bidur", ath: "fer eftir útfærslu loftsins" }),
  l("milliloft.burt.m2", "Milliloft", "Rífa milliloft sem fer", "m2", null),
  ...herbergi("afgreidsla", "Afgreiðsla"),
  ...herbergi("kaffistofa", "Kaffistofa"),
  l("hurdir.innkeyrslu", "Hurðir", "Innkeyrsluhurðir", "stk", "innkeyrsluhurd"),
  l("hurdir.gongu", "Hurðir", "Gönguhurð í útvegg", "stk", "gonguhurd"),
  l("op.ny", "Hurðir", "Saga ný op í útvegg og styrkja", "stk", null, { stada: "bidur", ath: "bíður burðarvirkishönnuðar og tilboðs í steinsögun" }),
];
