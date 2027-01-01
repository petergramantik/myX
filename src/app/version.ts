// Verze aplikace a „Co je nového“. Drobnosti zvyšují setinu (1.0 → 1.0.1), větší změny desetinu (1.0 → 1.1).
export const APP_VERSION = "1.52-dev.1";

export interface Release { version: string; date: string; title: string; items: string[] }

export const RELEASES: Release[] = [
  { version: "1.52-dev.1", date: "2026-12-22", title: "Audit: dekodér, spojené ponory a synchronizace", items: [
    "Počítač nastavený na stopy a °F: hloubky, zastávky a teplota se převedou na metry a °C (A149).",
    "Úseky na otevřeném okruhu (bailout) se nepočítají do citlivosti a linearity čidel, vstřiků O₂ a odchylek od setpointu; vstřiky a dávky O₂ počítají s hustotou vody (A150).",
    "Spojený ponor: souhrn ze všech částí (pO₂, teplota, CNS, scrubber, úseky OC…), v počtu ponorů jeden, doba bez času na hladině (A151).",
    "Tlak DiveCAN 0xFFFF = bez údaje (A152).",
    "Historie lahví: ponory ve stejném čase jako plnění a kontroly (posun o 1–2 h), starší „Potvrdit“ se převede (A147).",
    "Stejný ponor z Bluetooth a z Cloudu / zálohy / synchronizace: uloží se jednou, údaje se sloučí; dřívější duplicity po potvrzení (A153).",
    "Synchronizace hlásí ponory, které se nenahrály nebo nestáhly; beze změny logbook nezapisuje (A154, A157).",
    "Zrušená odpověď „omyl / bailout“ se synchronizací nevrátí; nastavení se slučuje po položkách (A155, A156).",
  ] },
  { version: "1.51.20", date: "2027-01-01", title: "Rozložení karty Ponory", items: [
    "Ponory: řádek s filtrem hodnocení se vejde na šířku i při větším písmu v telefonu, menší mezera pod hledáním; stránka už nepřeteče do strany, takže spodní menu zůstane na místě (A195).",
  ] },
  { version: "1.51.19", date: "2027-01-01", title: "Hodnocení ponoru hvězdičkami", items: [
    "Hodnocení ponoru 1–5 hvězdiček a samostatný příznak ❗ Problém (ponor může mít obojí); dřívější 👍 = ★★★★, 👎 = ★★ (staré hodnocení v datech zůstává); v seznamu „★4“, filtr Vše / ★4+ / ★1–2 / ❗; průměrné hodnocení u lokality; hvězdičky i v obrázku ponoru (A194).",
  ] },
  { version: "1.51.18", date: "2026-12-31", title: "Barevné rámečky v seznamu ponorů", items: [
    "Seznam ponorů: barevný rámeček podle upozornění i v plném zobrazení (A193); rozpracovaný ponor s modrým čárkovaným rámečkem v obou zobrazeních (A192).",
    "Sdílené srovnání: objemy on-board lahví jako text, bez zadaných objemů se sekce vynechá (A190).",
  ] },
  { version: "1.51.17", date: "2026-12-31", title: "Sdílené srovnání: legenda a posuvník", items: [
    "Srovnání ponorů uložené jako stránka (HTML): legenda grafů v původní velikosti, posuvník funguje i ve stažené stránce – tažením po grafu se ukáže čas a hodnoty obou potápěčů, dvojklep zruší (A188, A189).",
  ] },
  { version: "1.51.16", date: "2026-12-31", title: "Sdílení souboru z WhatsAppu", items: [
    "Sdílený soubor: z položek sdílení se vybere databáze (WhatsApp může soubor poslat jako text), databáze v jiném kódování nebo s bajty navíc se opraví; když se soubor nenačte, chyba ukáže název, typ, velikost a první bajty (A187).",
  ] },
  { version: "1.51.15", date: "2026-12-31", title: "Sestavy automatik: technická, rekreační, sidemount, rebreather, stage", items: [
    "Výstroj → Automatiky: ＋ Přidat sestavu s výběrem druhu (technická, rekreační, sidemount, rebreather, stage / CCR bailout, jiná) a předvyplněnými díly; jeden nebo dva posty (levý / pravý, u rebreatheru O₂ / diluent) s 1. stupněm, až třemi 2. stupni s rolí (primární, oktopus, long hose, necklace) a hadicemi a příslušenstvím (HP manometr, inflátor, suchý oblek…); sériová čísla; u rebreatheru servis přístroje; panel sestavy s posty vedle sebe a termíny servisu jen u 1. a 2. stupňů a rebreatheru; závada se dá přiřadit dílu; starší sestavy zůstávají (druh Jiná) (A186).",
  ] },
  { version: "1.51.14", date: "2026-12-30", title: "Strany potápěčské: správné základní údaje", items: [
    "Lokalita ze Stran potápěčských: Stát, Oblast, Typ, nadmořská výška a max. hloubka podle popisků stránky (opravená chybná oblast); hodnocení a viditelnost odstraněny – víc v odkazu na stránku lokality; lokality načtené dřív se po otevření načtou znovu (A185).",
  ] },
  { version: "1.51.13", date: "2026-12-30", title: "Fotky parťáků u ponoru", items: [
    "Parťáci v rozpracovaném ponoru a v detailu ponoru (B&L) s fotkou – vlastní, jinak ze sdíleného profilu; bez fotky barva a iniciály. Fotky i v rychlé volbě parťáků, při výběru majitele počítače a v seznamu Buddy (bez fotky iniciála) (A184).",
  ] },
  { version: "1.51.12", date: "2026-12-30", title: "Bailout: Norm / Stres vpravo", items: [
    "Graf bailoutu: přepínač Norm / Stres zarovnaný k pravému okraji (A183).",
  ] },
  { version: "1.51.11", date: "2026-12-30", title: "Bailout: přepínače na jednom řádku, stresová spotřeba", items: [
    "Graf bailoutu: přepínače Výstup / Potřeba (Výstup první a výchozí) a Norm / Stres na jednom řádku (A182).",
    "„Krizová spotřeba“ přejmenovaná na „stresová spotřeba“ v Nastavení, upozorněních i nápovědě; výpočty normální a stresový.",
  ] },
  { version: "1.51.10", date: "2026-12-30", title: "Rozjetá čidla oranžově", items: [
    "Graf pO₂: úseky, kde se čidla rozcházejí, jsou průhledně oranžové místo zelené, i v legendě (A181).",
  ] },
  { version: "1.51.9", date: "2026-12-30", title: "Nasycení tkání: jeden graf, přesycení a co z něj plyne", items: [
    "Jeden graf Nasycení tkání s přepínačem Celkem / N₂ / He a společnou škálou; tkáně mezi snímky Petrelu dopočítané ze skutečného pO₂ (A175).",
    "Pohled Přesycení: jak blízko povolené meze je každá tkáň, zvýrazněná vedoucí tkáň (A176).",
    "Pod grafem: stav při vynoření a odhad, za jak dlouho budou tkáně v rovnováze s hladinou (na Přehledu odpočet), zbytková zátěž na začátku opakovaného ponoru, kdo určoval strop a kde se zátěž snižovala (A177–A180).",
  ] },
  { version: "1.51.8", date: "2026-12-30", title: "Graf teploty a baterie, bailout „Výstup v čase“", items: [
    "Teplota a baterie: vyhlazené čáry bez poskakování na poslední číslici (přesné hodnoty v popisku posuvníku), osa baterie aspoň 0,2 V s hranicí slabé baterie, souhrnný řádek pod grafem (A173).",
    "Bailout: pohled „Výstup v čase“ místo „Podle hloubky“ – profil ponoru a z okamžiku problému promítnutý výstup na hladinu obarvený plynem, s litry po plynech; přepínače Potřeba / Výstup v čase a Praktický / Krizový (A174).",
  ] },
  { version: "1.51.7", date: "2026-12-30", title: "Rychlá volba grafu", items: [
    "Grafy ponoru: řádek štítků pro skok na graf – zůstává nahoře, zvýrazní graf na obrazovce, tečka u grafu s upozorněním; při přechodu na sousední ponor zůstaneš na stejném grafu (A172).",
  ] },
  { version: "1.51.6", date: "2026-12-30", title: "Bailout: výstupový profil a pohled podle hloubky", items: [
    "Výstup pro výpočet bailoutu: Standard 9 m/min, GUE, Ratio Deco, 9 / 3 / 1 (9 m/min do 50 % max. hloubky, 3 m/min do 25 %, 1 m/min na hladinu) nebo vlastní pásma a zastávky; čas výstupu se odečte od dekomprese (A171).",
    "Graf bailoutu – pohled „Podle hloubky“: kde je který plyn dýchatelný a jak by se při problému ve zvoleném okamžiku dýchal cestou nahoru, s litry a místem, kde by došel (A170).",
  ] },
  { version: "1.51.5", date: "2026-12-30", title: "Bailout: praktický a krizový výpočet", items: [
    "Hranice hypoxického bailoutu pO₂ 0,16 bar podle agentur – 18/45 na hladině ve vyšší nadmořské výšce už varování nedostane (A167).",
    "Dva výpočty bailoutu: praktický (krizová spotřeba jen prvních pár minut, pak běžná) a krizový (krizová po celou dobu); upozornění se řídí praktickým, nedostatek jen v krizovém je informace. V Nastavení → Výbava nová běžná spotřeba a délka krizové spotřeby (A168).",
    "Graf bailoutu: přepínač Praktický / Krizový, v popisku jeden řádek na plyn (potřeba / s sebou, chybí), legenda jen s plyny a vysvětlivkou čar, časy a litry stejné jako v upozornění (A169).",
  ] },
  { version: "1.51.4", date: "2026-12-22", title: "Opravy z auditu: bezpečnost dat a bailout", items: [
    "Bailout: MOD i u trimixu podle pO₂ 1,6 (podle tlaku na hladině a hustoty vody); plyn pod pO₂ 0,18 jen jako nouzový s varováním „Bailout: hypoxický plyn“.",
    "Rozpracovaný ponor se automaticky spáruje jen s nejbližším následujícím ponorem (od 15 min před založením do 48 h) bez vlastních údajů; spárování jde v hlášce vrátit. Spárování zachová skrytá upozornění, verdikt CO₂ a lahve.",
    "Výměna vápna „Dnes“ po ponoru: reLog podle časovače pozná, jestli byla před ponorem, nebo po něm (jinak se zeptá); dřívější výměny zadané na začátek dne nabídne opravit. Bez časovače žádné falešné „vyčerpán“; jedna stupnice barev (žlutě pod prahem, červeně pod 20 %). Krátký ponor s 239 min časovače už není nová náplň.",
    "Záloha: vždy vlastní data i při otevřeném cizím logu; obnova přeskočí nečitelný ponor (uloží ho stranou) a vrátí i smazané lahve, sestavy, čidla a baterie.",
    "Rozepsaná poznámka a hodnocení se uloží i při Zpět, přepnutí aplikace a aktualizaci; nová verze se při rozepsaném textu nebo probíhající práci nenačte sama, ale nabídne tlačítko „Načíst“.",
    "Varování CO₂ podle verdiktu posledního ponoru (porucha čidla ho zruší, podezřelá hodnota je žlutá); stárnutí čidla jen proti ponorům se stejným čidlem.",
    "Smazání lokality nebo buddyho uklidí i přiřazená jména z cizích logů, majitele počítačů a rozpracované ponory; skutečné varování vysokého pO₂ mimo úsek OC zůstane i po „omyl“.",
    "„Smazat všechna data v tomto telefonu“ smaže i logy ostatních, místní nastavení a klíč synchronizace.",
    "Drobnosti: termín platí celý den, první počítač v prázdném logu se zeptá, čí je, lahve v rebreatheru u všech nově stažených ponorů, rychlejší seznam a hledání ponorů, ošetřené chyby při startu a zápisu dat.",
  ] },
  { version: "1.51.3", date: "2026-12-22", title: "Odkaz na CV z profilu", items: [
    "Profil: odkaz „🪪 CV“ na řádku Profil rovnou otevře životopis.",
    "Životopis: nadpis „Statistiky z reLogu“.",
  ] },
  { version: "1.51.2", date: "2026-12-22", title: "Certifikace: nejdřív fotka karty", items: [
    "Certifikace: fotka karty je první položkou formuláře – po jejím přidání se údaje rovnou načtou.",
    "Oprava: po přidání další certifikace stránka neskočí na konec nového formuláře.",
  ] },
  { version: "1.51.1", date: "2026-12-22", title: "Certifikace z fotky karty", items: [
    "Certifikace: „Načíst údaje z fotky“ – text karty se rozpozná přímo v telefonu (fotka nikam neodchází) a předvyplní agenturu, kurz, přístroj, datum a číslo karty; vyplněná pole se bez dotazu nepřepíšou. Rozpoznávač se stáhne při prvním použití.",
  ] },
  { version: "1.51", date: "2026-12-22", title: "Profil a potápěčský životopis", items: [
    "Profil (B&L → Profil): fotka, jméno, bio (volitelně i anglické), certifikace s fotkami karet (agentury včetně ASTD), pojištění, kontakt pro případ nouze a výstroj; části jsou rozbalovací.",
    "Fotky: úprava výřezu v masce – kolečko u profilu a buddyho, obdélník se zaoblenými rohy u karty; posun prstem, zvětšení sevřením prstů nebo posuvníkem. Klepnutím na fotku: Upravit výřez, Změnit, Smazat.",
    "Počet ponorů: ponory před reLogem (celkem, z toho CCR, volitelně hodiny na CCR) se sečtou s ponory v reLogu; zobrazení po stovkách („500+“) nebo přesně.",
    "Záhlaví: místo názvu karty malá profilová fotka a křestní jméno; v cizím logu fotka a jméno buddyho.",
    "Životopis na 1 × A4 česky nebo anglicky: výběr položek štítky, certifikace s fotkami karet, statistiky, výstroj, pojištění a kontakt ve dvou sloupcích, logo reLogu a adresa; sdílení jako obrázek nebo tisk / PDF.",
    "Varování měsíc před koncem platnosti pojištění a certifikací.",
    "Sdílení profilu do reLogu buddymu (fotka, jméno, bio, počet ponorů, názvy certifikací); u jiné přiřazené fotky reLog nabídne, kterou zachovat.",
  ] },
  { version: "1.50.3", date: "2026-12-22", title: "Zvýraznění položky legendy", items: [
    "Legenda grafu: položka, u které se ukazuje maximum nebo minimum, má zvýrazněný rámeček (A137).",
  ] },
  { version: "1.50.2", date: "2026-12-22", title: "Maximum a minimum z legendy grafu", items: [
    "Grafy (A136): klepnutí na veličinu v legendě ukáže okamžik jejího maxima, druhé klepnutí minimum. U přepínatelných legend řadu skryje až třetí klepnutí.",
    "Profil a strop: použité plyny v legendě v barvě plynu.",
    "Profil a strop: zapínatelná teplota se stupnicí vpravo.",
  ] },
  { version: "1.50.1", date: "2026-12-22", title: "Zásoba vápna", items: [
    "Zásoba vápna (N15): na obrazovce Scrubber stav zásoby, doplnění a velikost náplně; každá výměna náplně se odečte. Při zásobě na 2 výměny žluté „Dochází zásoba“ na kartě i na dlaždici Scrubber.",
    "Scrubber jde otevřít i z Výstroje; historie náplní je sbalená.",
  ] },
  { version: "1.50", date: "2026-12-22", title: "Nové jádro, imperiální jednotky, kontrola čidel a scrubber podle zátěže", items: [
    "Jádro aplikace přestavěno: logy se převádějí do společného modelu ponoru, dekódování Shearwater je samostatný adaptér – další výrobci (např. Divesoft) půjdou přidat bez zásahu do analýz.",
    "Analýzy se řídí tím, co log obsahuje: chybí-li v logu údaj (napětí čidel, setpoint, CO₂, tlačítka), příslušná analýza se skryje místo chybného výsledku.",
    "Spojený ponor (víc záznamů počítače) bere stav baterie, scrubberu a CNS na konci z poslední části.",
    "Všechny výsledky analýz ověřeny na 339 ponorech proti předchozí verzi – beze změny. Ponory se po spuštění jednou přepočítají.",
    "Nastavení → Zobrazení → Jednotky: metrické nebo imperiální (ft, psi, °F, cuft, lb). Převádí se texty, upozornění, grafy i zadávání tlaků a hloubek; uložená data zůstávají metrická.",
    "pO₂ a parciální tlaky (bar), CO₂ (mbar), hustota plynu (g/l) a objem lahve (l) zůstávají v původních jednotkách.",
    "Proplach diluentem: po plném proplachu smyčky reLog porovná čidla s hodnotou diluentu v dané hloubce – upozornění u ponoru a tabulka na obrazovce čidel.",
    "Scrubber podle zátěže: kapacita z výdrže nastavené na časovači (× 1,6 l/min CO₂); spotřeba O₂ z lahví nejvýš 2 l/min (víc jsou ztráty – proplachy, odpouštění, O₂ na deko), odhad z doby v rozmezí 0,8–1,6 l/min.",
  ] },
  { version: "1.49.6", date: "2026-12-21", title: "Srovnání: kolik ponorů má společný ponor", items: [
    "Srovnání: pod společnými ponory informace, kolik tvých ponorů má společný ponor a proč ostatní chybí (A135).",
  ] },
  { version: "1.49.5", date: "2026-12-21", title: "Obnova doplní chybějící údaje ponoru", items: [
    "Obnova ze zálohy doplní u ponorů změněných po vytvoření zálohy údaje, které v záznamu chybí (příprava a tlaky, lahve, poloha…); co jsi zadal mezitím, zůstane.",
  ] },
  { version: "1.49.4", date: "2026-12-21", title: "Oprava ztráty údajů posledního ponoru", items: [
    "Oprava: na novém zařízení (nebo po přesunu na novou adresu) mohlo automatické rozpoznání on-board lahví vytvořit u posledního ponoru prázdný záznam, který přepsal lokalitu, lahve a tlaky. Teď se lahve rozpoznávají až po načtení logbooku a prázdný automatický záznam nikdy nepřebije záznam s údaji.",
    "Obnova ze zálohy vrátí údaje ponoru přepsané touto chybou a smaže nepoužité automaticky založené on-board lahve.",
  ] },
  { version: "1.49.3", date: "2026-12-21", title: "Rekalibrace CO₂ skryje „podhodnocuje“", items: [
    "Čidlo CO₂: po rekalibraci se upozornění „podhodnocuje“ (oříznutá nula) skryje, dokud nerozhodne další ponor.",
  ] },
  { version: "1.49.2", date: "2026-12-21", title: "reLog na relog.divers.tv", items: [
    "Aplikace se přestěhovala na relog.divers.tv. Na staré adrese oznámení se zálohou a odkazem; data přeneseš zálohou (Nastavení → Data). Aplikaci na ploše nainstaluj znovu z nové adresy.",
  ] },
  { version: "1.49.1", date: "2026-12-21", title: "Offline režim i na nové doméně", items: [
    "Oprava: na relog.divers.tv se aplikace po obnovení stránky nespustila (ERR_FAILED) – offline kopie stránky se ukládala jako přesměrovaná odpověď.",
  ] },
  { version: "1.49", date: "2026-12-21", title: "Synchronizace i s číslem ponoru z Cloudu", items: [
    "Synchronizace přes Worker přenáší i číslo ponoru ze Shearwater Cloud, model počítače a výrobce – spojené ponory zůstanou spojené i na dalším zařízení. Starší ponory se doplní automaticky (vyžaduje nový Worker).",
  ] },
  { version: "1.48.22", date: "2026-12-20", title: "Lahve a spotřeba, bailout s přeléváním", items: [
    "Před a po ponoru → Lahve a spotřeba: každá lahev jeden řádek (plyn barevně, role, před → po, úbytek), chybějící tlaky „doplň“ a jejich počet v záhlaví, úpravy po klepnutí na lahev, souhrn spotřeby pod lahvemi. Hydratace a kalibrace v samostatném panelu Příprava.",
    "Bailout: když plyn dojde, pokračuje se dalším dýchatelným (dřív falešné „Bailout by nestačil“, např. vzduch na deko + TMX). Pořadí: dýchatelný, víc O₂, při stejném O₂ méně N₂. Započítá se i externí O₂ (od 6 m) a diluent s tlakem po ponoru.",
    "Zavřená on-board lahev: když je tlak po ponoru vyšší než první tlak v logu, tlak z logu (zbytek v hadicích) se nepoužije.",
  ] },
  { version: "1.48.21", date: "2026-12-20", title: "Poslední ponor s ikonou umístění", items: [
    "Přehled → Poslední ponor: u lokality nová ikona umístění (stejná jako v Kde jsem).",
  ] },
  { version: "1.48.20", date: "2026-12-20", title: "Oprava napětí 3,6 V a 3,7 V baterií", items: [
    "Napětí baterie Petrelu a prahy varování se u SAFT 3,6 V a Li-ion 3,7 V (Peregrine) četly špatně (např. 0,86 V místo 3,42 V). Opraveno i zpětně u uložených ponorů.",
    "Typy baterií SAFT 3,6 V a Li-ion 3,7 V se zobrazují názvem; místo procent (Petrel u nich zapisuje vždy 100 %) napětí a rezerva nad prahem varování.",
    "V detailu baterie vysvětlivka, proč procenta u SAFT, Li-ion a NiMH nejsou spolehlivá.",
  ] },
  { version: "1.48.19", date: "2026-12-19", title: "Seznam ponorů: hledání nahoře, Filtry", items: [
    "Seznam ponorů: nahoře hledání a přepínač zobrazení, pod ním hodnocení, výběr a nové tlačítko Filtry – rozbalí plyny, tagy, parťáky a řazení. Počet aktivních filtrů je vidět na tlačítku.",
    "Kde jsem na Přehledu: nová ikona umístění.",
  ] },
  { version: "1.48.18", date: "2026-12-19", title: "Tlačítka vždy vedle sebe", items: [
    "Řádky se dvěma nebo třemi tlačítky se už nezalamují pod sebe (i při větším písmu v telefonu) a mají kratší popisky: Moje poloha | Souřadnice, Omylem | Skutečný | Ponor ›, Vyměnit | Upravit u baterií, Zadat čidlo | Jen kalibrace, Načíst znovu | Zrušit…",
  ] },
  { version: "1.48.17", date: "2026-12-18", title: "Tlačítka u čidel", items: [
    "Čidla O₂: tlačítka Vyměnit a Upravit (Vyjmout odebráno – datum vyjmutí jde zadat v Upravit).",
    "Čidlo CO₂: tlačítka Kalibrace a Poslední ponor vždy vedle sebe.",
  ] },
  { version: "1.48.16", date: "2026-12-18", title: "Režim Log: profil hned pod panelem", items: [
    "V režimu Log je graf Profil a strop hned pod panelem, nad upozorněními.",
  ] },
  { version: "1.48.15", date: "2026-12-18", title: "Režim Log: lokalita, parťáci a počasí", items: [
    "Panel v režimu Log nemá hlavičku s lokalitou (název je nad ním); pořadí ponoru na lokalitě je v mřížce.",
    "Po hodnocení a poznámce parťáci, pod nimi počasí na jednom řádku (nebo „Lokalita nemá polohu · Doplnit ›“).",
    "Doplnit polohu lokality: sloučit s mou lokalitou s polohou, spárovat se Stranami potápěčskými, moje poloha nebo souřadnice. Počasí se pak dotáhne samo.",
  ] },
  { version: "1.48.14", date: "2026-12-18", title: "Režim Log: stránka logbooku", items: [
    "Režim Log v detailu ponoru má jeden panel jako stránka logbooku: lokalita, zanoření a vynoření, délka, hloubky, deko, voda a vzduch, povrchový interval, přístroj a plyny, parťáci, hodnocení a poznámka.",
  ] },
  { version: "1.48.13", date: "2026-12-18", title: "Detail ponoru: Tech | Log a nový panel B&L", items: [
    "Detail ponoru: přepínač Tech | Log u názvu lokality (výchozí v Nastavení → Zobrazení)",
    "Nový panel B&L: lokalita s pořadím ponoru, počasí a teplota vody, parťáci s počtem společných ponorů",
    "Počasí se dotáhne i u importovaných a starších ponorů (lokalita s polohou)",
  ] },
  { version: "1.48.12", date: "2026-12-18", title: "Detail ponoru: upozornění v jednom řádku", items: [
    "Detail ponoru začíná daty: pod hlavičkou řádek počítače a módu, upozornění, dotazy (omylem přepnutý bailout, pSCR) a skrytá upozornění jsou pod jedním rozbalovacím řádkem „Upozornění“ s počtem.",
  ] },
  { version: "1.48.11", date: "2026-12-18", title: "Upozornění s odkazem na nastavení", items: [
    "U upozornění, jejichž hranici jde nastavit (bailout, SurfGF, pO₂, CO₂, setpoint, čidla O₂, baterie, scrubber), je odkaz „Nastavení ›“ – otevře přímo příslušnou položku a krátce ji zvýrazní.",
  ] },
  { version: "1.48.10", date: "2026-12-18", title: "Spolehlivé spuštění bez signálu", items: [
    "Oprava: aktualizace při slabém signálu mohla smazat uloženou kopii aplikace a bez sítě se pak nespustila. Nová verze se teď aktivuje jen úplně stažená, jinak zůstane stará.",
    "Spuštění nečeká na síť: aplikace se načte z uložené kopie hned a na pozadí si stáhne novinky (i při slabém signálu, kdy síť „visí“).",
  ] },
  { version: "1.48.9", date: "2026-12-18", title: "Odpověď na bailout se už neztrácí", items: [
    "Oprava: po aktualizaci se aplikace znovu ptala na omylem přepnutý bailout, i když odpověď už byla uložená (přepočet souhrnů běžel dřív, než se načetl logbook). Souhrny se teď s odpovědí srovnají i po synchronizaci z jiného zařízení.",
    "Text úseku OC je jasnější: „0′07″–6′34″ na plyn 99/0, potápěč přitom až v 40 m“.",
  ] },
  { version: "1.48.8", date: "2026-12-18", title: "Bailout s důvodem, lahev zavřená od začátku v Před ponorem", items: [
    "Když bailout chybí, protože žádný plyn s sebou nejde v té hloubce dýchat, upozornění zní „Chybí bailout pod X m“ a uvádí důvod (např. vzduch povolen v Nastavení jen do 40 m).",
    "On-board lahev zavřená už od začátku: Před ponorem nebere tlak z logu (tlak v hadicích), nenabízí ho k potvrzení a nezapisuje ho do Výstroje.",
  ] },
  { version: "1.48.7", date: "2026-12-18", title: "Obecná ikona sdílení", items: [
    "Tlačítko sdílení v detailu ponoru a ve srovnání má obecnou ikonu sdílení (tři kroužky spojené čarami).",
  ] },
  { version: "1.48.6", date: "2026-12-18", title: "Obrázek ponoru: max. TTS", items: [
    "V obrázku ponoru je místo SurfGF max. TTS (nejdelší čas k hladině během ponoru).",
  ] },
  { version: "1.48.5", date: "2026-12-18", title: "Sdílení ponoru jako obrázek", items: [
    "Detail ponoru → ⤴ → „Jako obrázek“: obrázek v barvách aplikace se základními údaji, profilem ponoru, plyny a u CC setpointy, CO₂ a scrubberem – rovnou do WhatsAppu, Messengeru… Lokalitu, parťáky a poznámku jde vynechat v Nastavení → Sdílení.",
  ] },
  { version: "1.48.4", date: "2026-12-18", title: "Omylem zapnutý bailout, varování CNS, obsluha počítače, externí O₂ od začátku", items: [
    "Přepnutí CC → OC (bailout) se pozná z logu a po ponoru se reLog zeptá: omylem, nebo skutečný bailout. U omylu pO₂ z čidel, falešné vysoké pO₂ a varování CNS jako False Alarm, upozornění na méně konzervativní deko počítače.",
    "Varování vysoké CNS z počítače má název (dřív „Neznámé varování B5 0x1“).",
    "Detail ponoru → Události: časová osa obsluhy počítače (OC a zpět, výběr plynu, setpoint).",
    "On-board lahev zavřená už na hladině = externí od začátku; pokles tlaku v hadicích se nepočítá do spotřeby.",
  ] },
  { version: "1.48.3", date: "2026-12-17", title: "Ruční kalibrace čidel O₂", items: [
    "Kalibraci čidel O₂ jde zadat ručně s datem a plynem (panel čidel na Přehledu a Historie čidel); poslední kalibrace je novější z ruční a odvozené z logu, ruční záznamy jdou smazat.",
    "Potvrzení kalibrace v „Před a po ponoru“ se zapisuje do stejného seznamu.",
  ] },
  { version: "1.48.2", date: "2026-12-17", title: "Obrazovka Scrubber a ruční výměna vápna", items: [
    "Klepnutím na dlaždici Scrubber se otevře obrazovka Scrubber: aktuální náplň (zbývá, stáří, ponory, max. CO₂, studená voda a hloubka), ruční výměna s potvrzením a možností zrušení.",
    "Po ruční výměně počítá reLog s plnou náplní; když další ponor nezačne s plným časovačem, upozorní na chybějící reset na počítači a zbývající čas počítá z ponorů.",
    "Historie všech náplní se seznamem ponorů, souhrn náplní a souvislost CO₂ s využitím a stářím náplně.",
    "Prahy upozornění scrubberu a datum náplně se přesunuly z Nastavení na obrazovku Scrubber.",
  ] },
  { version: "1.48.1", date: "2026-11-28", title: "Ikona pro Android bez rámečku", items: [
    "Android: ikona na ploše vyplní celý tvar launcheru (bez vnitřního rámečku), „reLog“ je větší a čitelnější.",
  ] },
  { version: "1.48", date: "2026-11-28", title: "reLog: nový název, angličtina, úplná záloha", items: [
    "Aplikace se jmenuje reLog – nový název a nová ikona (plocha telefonu, záhlaví, záložka prohlížeče; pro malé velikosti zjednodušená). Data i synchronizace beze změny.",
    "Angličtina: celá aplikace včetně upozornění, analýz a nápovědy; volba jazyka v Nastavení → Zobrazení (výchozí podle jazyka telefonu). Datum a čísla podle jazyka.",
    "Hlášky neutrálně (bez humoru) – přepínač v Nastavení → Zobrazení, platí pro všechny jazyky.",
    "Úplná záloha všech dat (ponory včetně čísla z Cloudu, logbook, Výstroj, logy ostatních, původní soubor Cloudu, nastavení zařízení) – Stáhnout nebo Sdílet zálohu…; připomínka na Přehledu (týdně / měsíčně / vypnuto) jen když se data od poslední zálohy změnila.",
    "Podpořit vývoj (Buy me a coffee) v Nastavení; anonymní počítadlo spuštění podle země (jen pro vlastníka).",
    "Štítek BETA v záhlaví; Přehled: u baterie Hlava 2 jen „HUD“.",
  ] },
  { version: "1.47.2", date: "2026-11-25", title: "Skutečná spotřeba ze zadaných lahví", items: [
    "Spotřeba O₂ a diluentu počítá i ručně zadané tlaky on-board lahví (zavřená lahev) – Poslední ponor na Přehledu, V kostce, Spotřeba plynu, osobní odhad O₂, srovnání; u tlaku „z logu“ / „zadáno“.",
  ] },
  { version: "1.47.1", date: "2026-11-25", title: "Spotřeba plynu za Před a po ponoru", items: [
    "Detail ponoru: panel Spotřeba plynu hned za „Před a po ponoru“.",
  ] },
  { version: "1.47", date: "2026-11-25", title: "Před a po ponoru, historie lahví, oblek", items: [
    "Před a po ponoru ve dvou částech: Před ponorem – lahve z Výstroje (výběr přes celou šířku, tlak ✓ potvrdit nebo naměřený, u on-board tlak z logu i z Výstroje, Potvrdit při rozporu nad 15 bar), „oblek“, hydratace, kalibrace; Po ponoru – tlaky lahví, které počítač neměří, „jenom oblek“, upozornění na novější záznam ve Výstroji.",
    "Výstroj: tlak lahve z historie (kontroly, plnění, ponory) – poslední událost vyhrává, starší ponor nepřepíše pozdější údaj; tlačítka Kontrola (✓ tlak sedí, nový tlak, plnění se směsí) a Historie.",
    "Spotřeba na oblek v detailu ponoru a průměr na Přehledu.",
  ] },
  { version: "1.46.1", date: "2026-11-24", title: "Stav výstroje bez tlaků", items: [
    "Pruh stavu výstroje počítá jen technickou připravenost: revize lahví, servisy a závady sestav; tlaky se nepočítají.",
  ] },
  { version: "1.46", date: "2026-11-24", title: "Stav výstroje, přidání lahví", items: [
    "Výstroj: pruh stavu nahoře podle podílu lahví a sestav v pořádku (5 stavů od „Výstroj v cajku, seš dobrej!“ po „Prodej to, než se něco stane :(“), vypínatelný v Nastavení.",
    "Lahve včetně RB jen přes ＋ Přidat lahev (i na Přehledu Výstroje); volba on-board pod druhem lahve předvyplní 3 l a plyn.",
  ] },
  { version: "1.45.2", date: "2026-11-24", title: "Argon, Mono a Plnění vedle sebe", items: [
    "Výstroj: sekce Mono, Argon a Plnění bez podkategorií podle objemu – lahve vedle sebe, podle plynu a od největšího objemu.",
  ] },
  { version: "1.45.1", date: "2026-11-24", title: "Pořadí skupin, karty lahví", items: [
    "Skupiny lahví s pořadím (✎ u skupiny: název, pořadí, smazání).",
    "Láhve: odstup mezi kartami, skupiny lahve vpravo dole, pod nimi pruh revize s dobou po termínu („Revize 3 roky po termínu“, pod rok v měsících).",
  ] },
  { version: "1.45", date: "2026-11-24", title: "Skupiny lahví", items: [
    "Lahve ve vlastních skupinách (např. RB, Kurzy; lahev i ve více): přiřazení v Láhve → Upravit → Skupiny, na Přehledu Výstroje přepínač Typ / Skupiny, přejmenování a smazání skupiny.",
    "Karty lahví v Láhvích se stejnými barvami jako dlaždice (rámeček podle plnosti, fialový pruh revize, stav u tlaku).",
  ] },
  { version: "1.44.4", date: "2026-11-24", title: "Doplnit podle plnicího tlaku", items: [
    "Lahve mimo rebreather: „Doplnit“ pod 85 % plnicího tlaku (výchozí 200 bar; procenta a tlak v Nastavení → Výbava, u lahve vlastní plnicí tlak). On-board lahve dál pod 100 bar.",
  ] },
  { version: "1.44.3", date: "2026-11-24", title: "Řazení lahví podle druhu, spolehlivější nasazení", items: [
    "Výstroj: lahev v pořádku má zelený rámeček (i s pruhem revize).",
    "On-board: O₂ a Diluent (diluenty seřazené podle plynu); ostatní lahve v podkategoriích podle druhu (S80, S40, 12 l, Dvojče…), uvnitř stejný plyn u sebe a od nejvyššího tlaku.",
  ] },
  { version: "1.44.2", date: "2026-11-24", title: "Revize lahví fialově", items: [
    "Dlaždice lahví: barva a stav ukazují jen plnost (OK / Doplnit / Prázdná / Ověřit); revize po termínu nebo do 30 dní jako fialový pruh dole (sytý po termínu, světlý do 30 dní).",
  ] },
  { version: "1.44.1", date: "2026-11-24", title: "Úprava lahve, barvy plynů", items: [
    "Výstroj → Lahve: u každé lahve rozbalovací „Upravit“; název lahve bíle a výrazně, plyn v barvě plynu.",
    "AIR místo „vzduch“ všude u plynů; O₂ všude světle modře (lahve, profil, tlaky lahví, bailout).",
  ] },
  { version: "1.44", date: "2026-11-24", title: "Výstroj, bailout podle plynů, SurfGF, trend čidel", items: [
    "Nová záložka Výstroj: lahve jako dlaždice v sekcích On-board, Stage, Twin, Mono, Argon a Plnění, seskupené podle plynu a řazené podle tlaku; stav OK / Doplnit / Prázdná / Ověřit / Revize; automatiky (1. a 2. stupeň se servisem, hadice), závady a jejich řešení; termíny revizí jen ve Výstroji.",
    "On-board lahve rebreatheru RB O2 n / RB DIL n: po ponoru se rozpozná, která lahev byla v rebreatheru, a převezme tlak na konci; nejednoznačné přiřazení se vybere v detailu ponoru. Lahve z Výstroje v „Před a po ponoru“ – zavřená lahev se nepřepíše („ověřit“).",
    "Bailout po ponoru podle plynů: vzduch do nastavené hloubky (40 m), EAN a O₂ podle MOD, trimix všude; násobek TTS pro dekompresi na OC (1,5); graf v záložce Grafy s profilem, žlutá dlaždice a upozornění BO jen při skutečném nedostatku.",
    "SurfGF při vynoření v detailu ponoru, upozornění GF nad hranicí (70 %) a trend na Přehledu; vypínatelné v Nastavení.",
    "Detail ponoru: pořadí V kostce (Hloubka, Doba, O₂, Diluent, Max. pO₂, Max. pN₂, Baterie, Scrubber…), „Před a po ponoru“ pod Profilem, panely B&L (lokalita a s kým) a Hodnocení (hodnocení a poznámka); hydratace před ponorem.",
    "O₂ čidla: trend citlivosti a linearity od instalace s včasným varováním. CO₂: tlačítka Porucha čidla / Skutečné CO₂ vedle sebe s vysvětlením.",
    "Baterie v hlavě: Hlava 1 / Hlava 2 s funkcí (solenoid, HUD a výstup pO₂). DB je třetí přepínač v B&L. Výpadek tlaku lahve = mezera v grafu.",
  ] },
  { version: "1.43", date: "2026-11-22", title: "Můj log, spotřeba ve srovnání, čidlo CO₂, řazení", items: [
    "DB → Databáze: první karta „Můj log“ – tvoje jméno (všude místo „Já“), období, počítače s Akcemi (přístroj, rebreather, vysílače, odebrat); Sdílet můj log: Vše nebo Vybrat ponory, malý odkaz na původní export Cloudu.",
    "Srovnání: spotřeba O₂ a diluentu (bary, s objemem litry a l/min), diluent při sestupu, graf tlaků on-board lahví; objem lahve parťáka jde zadat ve srovnání.",
    "Detail ponoru: u ponoru parťáka tlačítka Porovnat a Otevřít (jeho ponor jen ke čtení, Zpět vrátí k tvému).",
    "Čidlo CO₂: stav Nevěrohodné / Podezřelé / Porucha, maximum nad 20 mbar se nepočítá, dokud ho nepotvrdíš; v detailu ponoru „Porucha čidla CO₂“ / „Skutečné CO₂“; seznam ponorů nad limitem, graf s datem.",
    "Seznam ponorů (plné zobrazení): řazení podle data, hloubky, doby (oba směry) a lokality.",
    "Stahování přes Bluetooth: ztracená odpověď → stejný blok znovu, Ukončit až po dokončení ponoru, na konci ukončení spojení (Petrel sám zavře Upload log).",
    "Jednotné názvy On-board / Off-board lahev.",
  ] },
  { version: "1.42", date: "2026-11-22", title: "Stahování přes Bluetooth, Před a po ponoru, další přístroje", items: [
    "Stažení ponorů přímo z počítače: Petrel 3 přes Bluetooth v Chrome na Androidu, Petrel 2 přes Android aplikaci „myX Petrel“ (Sdílet → myX). Jen čtecí příkazy, každý ponor se uloží hned, po přerušení spojení se myX znovu připojí a naváže, kde ponor přestal; duplicity s exportem Cloudu se poznají.",
    "Cizí počítač: ve výchozím stavu jen poslední ponor, uloží se do DB majitele nebo do nové DB přiřazené buddymu.",
    "Rozpracovaný ponor: sekce „Před a po ponoru“ – tlaky onboard a offboard lahví (lahev a plyn z nabídky, argon do obleku), potvrzení kalibrace O₂ a CO₂; poloha a počasí z místa a času ponoru, horní ＋ aktualizuje polohu a otevře ponor; páruje se s logem 3 h před až 48 h po založení.",
    "Spotřeba plynu: skutečná spotřeba O₂ a diluentu z lahví v Před a po ponoru (bary a litry), bailout jako externí diluent; ruční spotřeba zrušena (starší zadání převedena).",
    "Další počítače a přístroje: mód z logu (CC, Gauge…), model počítače, typ přístroje (eCCR, pSCR s odhadem pO₂ ve smyčce); ponory bez čidel bez nesmyslných varování; nepodporované typy skryté, ale uložené.",
    "Baterie v hlavě podle modelu rebreatheru (X-CCR, FLEX2, FX, JJ, Tres Presidentes): počet, typ a funkce (#1 solenoid, #2 HUD); alarm „Porucha solenoidu / baterie v hlavě“ označí baterii solenoidu jako podezřelou.",
    "Scrubber u každého rebreatheru (i ruční náplň bez časovače), procenta na Přehledu; nová čidla se štítkem NOVÉ, výběr čidla ze seznamu, historie s datem vyjmutí; nepojmenované vysílače tlaku T1/T2 v Nastavení.",
    "Upozornění jde u ponoru skrýt (jedno nebo celou kategorii); dlaždice Proplach; běžné přepnutí setpointu se nehlásí (jen pozdní); „Varování z počítače (význam neznámý)“ místo chybného „Hlášení CO₂“.",
    "Lokality: ruční souřadnice a poloha z ponoru; posuvník grafu po skoku na událost zapulzuje; sdílení ponoru s návodem pro příjemce.",
    "Opravy: stisky tlačítek po první hodině ponoru se řadily o hodinu dřív; sdílený soubor, který nejde načíst, ukáže důvod.",
  ] },
  { version: "1.41.3", date: "2026-11-20", title: "Přepočet ponorů", items: [
    "Po aktualizaci se znovu přepočítají údaje všech ponorů (i cizích logů), takže tlaky z vysílačů se ukážou i u logů načtených před verzí 1.41.2.",
  ] },
  { version: "1.41.2", date: "2026-11-20", title: "Import a tlaky z vysílačů", items: [
    "Import nepřestane na ponoru, který nejde přečíst – přeskočí ho, načte ostatní a nahlásí čísla přeskočených.",
    "Tlaky lahví z bezdrátových vysílačů Shearwater (AI) – když log nemá tlaky z DiveCAN a vysílače jsou pojmenované (D1 = diluent, O2 = kyslík), použijí se pro spotřebu, doplnění diluentu a graf tlaku.",
  ] },
  { version: "1.41.1", date: "2026-11-20", title: "Oprava Nastavení", items: [
    "Sekce s Workerem a klíčem se jmenuje „Synchronizace“ – v Nastavení je jen jedna sekce „Dev“ (přepínač dev verze).",
  ] },
  { version: "1.41", date: "2026-11-20", title: "Dev verze", items: [
    "Nastavení → Dev: přepnutí do testovací verze s novinkami ve vývoji (štítek DEV v záhlaví).",
    "Dev verze pracuje na vlastní kopii dat (vlastní i cizí logy, nastavení), nesynchronizuje a do běžné verze nic nepřenese; kopii jde obnovit z běžné verze.",
  ] },
  { version: "1.40.3", date: "2026-11-20", title: "Logo a kompaktní log", items: [
    "Logo v záhlaví je součástí aplikace – bez zpoždění, ostré, i offline.",
    "Opravena rozbitá ikona po nepovedené aktualizaci (bez sítě se místo obrázků už nevrací stránka aplikace).",
    "Kompaktní log: ponory bez problému mají zelený rámeček.",
  ] },
  { version: "1.40.2", date: "2026-11-20", title: "Události pod grafy", items: [
    "Text událostí zarovnaný pod sebe, vlevo vyčnívají jen tečky.",
  ] },
  { version: "1.40.1", date: "2026-11-20", title: "Profil a dekomprese", items: [
    "Profil a strop: přepínač stisků tlačítek je vidět pořád, popis grafu sbalený.",
    "Dekomprese: TTS, @+5 a čas na zastávce rostou shora dolů, NDL zdola nahoru.",
    "Tenký profil hloubky ve všech grafech sahá až ke spodnímu okraji.",
  ] },
  { version: "1.40", date: "2026-11-20", title: "Grafy: osy, legenda, zátěž", items: [
    "Jednotky u levé i pravé osy všech grafů.",
    "Legenda odpovídá grafu: čárkované a tečkované čáry, svislé značky (dávky O₂, tlačítka, doplnění diluentu) jako svislá čárka.",
    "Graf pO₂: osa vždy do 1,6 bar, přerušované čáry na maximu pO₂ a na 1,6 s hodnotou na ose.",
    "Zátěž spojitější: počítá se i v rušených úsecích, když má okno dost čistých dat; mezery do 3 min přemostěné tečkovaně (dopočteno).",
    "Při přechodu na sousední ponor zůstane otevřená stejná záložka.",
    "Graf Rychlost: kratší název, vysvětlení v Popisu grafu.",
  ] },
  { version: "1.39.6", date: "2026-11-20", title: "Dekomprese a hlášení CO₂", items: [
    "Graf Dekomprese: NDL tence na pravé ose omezené na 30 min, TTS, @+5 a čas na zastávce mají celé měřítko; přesné NDL v pruhu pod grafem.",
    "„Chyba CO₂ čidla (P)“ přejmenováno na „Hlášení CO₂ z počítače (P)“ – u každého výskytu hodnota CO₂ a odkaz do grafu; „ber s rezervou“ jen při nemožných hodnotách čidla.",
  ] },
  { version: "1.39.5", date: "2026-11-20", title: "Ovládání grafů", items: [
    "Tlačítka − 0 + jsou v řádku s nadpisem grafu, graf má zase celou šířku.",
    "Přepínač pO₂ / mV je pod grafem vpravo; první graf se jmenuje „Profil a strop“.",
  ] },
  { version: "1.39.4", date: "2026-11-20", title: "Odkazy do grafů", items: [
    "Vysoké CO₂ a slabá / kritická baterie mají odkaz do grafu (maximum CO₂, první pokles napětí pod práh).",
    "Popis pod grafy je ve sbalovacím řádku „Popis grafu“ (výchozí sbaleno).",
  ] },
  { version: "1.39.3", date: "2026-11-20", title: "Události pod grafy", items: [
    "Události pod grafem chronologicky, každá situace na vlastním řádku.",
    "Sbalovací řádek „Události (N)“ (výchozí sbaleno, stav se pamatuje pro každý graf); odkaz z upozornění ho rozbalí a událost zvýrazní.",
  ] },
  { version: "1.39.2", date: "2026-11-19", title: "Události pod grafy", items: [
    "Přepnutí setpointu (a pozdní přepnutí jako informace) už pod grafem ani s odkazem do grafu není – jen v Událostech.",
    "Pozdní přepnutí jako varování vede posuvníkem přímo na okamžik přepnutí.",
    "Události bez krátkého popisu ukazují pod grafem svůj text.",
  ] },
  { version: "1.39.1", date: "2026-11-19", title: "Ovládání grafů", items: [
    "Odkaz z upozornění jen posune na graf (i s nadpisem) a nastaví posuvník, nepřibližuje.",
    "Vpravo od grafů tlačítka + / 0 / − (přiblížení kolem posuvníku, celý graf, oddálení).",
    "Posuvník u okraje přiblíženého grafu plynule posouvá výřez.",
  ] },
  { version: "1.39", date: "2026-11-19", title: "CO₂ a dechová práce", items: [
    "Grafy CO₂ a zátěže sloučeny do jednoho: CO₂ hlavní, zátěž a hustota plynu tence na pravé ose; místo šedých pásem mezery s důvodem v pruhu pod grafem.",
    "Zátěž chybí kratší dobu: po přepnutí SP a ruční dávce jen do ustálení pO₂, po doplnění diluentu 90 s. Ruční dávky podle analýzy dávek (už ne falešně při klesání).",
    "Doplnění diluentu se nepočítá, když jsi během minuty klesal (ADV při sestupu); čárky v grafu jsou výraznější.",
    "Pod legendou grafů pO₂, CO₂ a tlaku barevná upozornění, která se jich týkají; klepnutím přiblížení.",
    "Časy: okamžik 2′15″, délka 2 min 15 s – všude stejně.",
    "Spojené ponory: tlačítko „Spojit s následujícím“ zrušeno, spojit zpět jde jen ručně oddělenou část.",
    "Nastavení: „minuty“ místo „min“. Drobná vylepšení Přehledu.",
  ] },
  { version: "1.38.1", date: "2026-11-19", title: "Pozdní přepnutí setpointu", items: [
    "Pozdní přepnutí se hodnotí jen u prvního přepnutí na vysoký SP v ponoru.",
    "Výchozí hranice 2 min po dosažení dna (vlastní hodnota zůstává).",
    "Nová volba v Nastavení → Setpoint: pozdní přepnutí jako žluté varování s tagem SP (výchozí vypnuto).",
  ] },
  { version: "1.38", date: "2026-11-19", title: "pO₂ z diluentu", items: [
    "Vysoké pO₂ nad 1,4 bar, které v hloubce dává sám diluent, už není varování – v grafu pO₂ je světle modré pásmo „pO₂ z diluentu“.",
    "Pásmo jde skrýt klepnutím v legendě, volba platí pro všechny ponory.",
    "Nad 1,6 bar zůstává vždy červené varování.",
  ] },
  { version: "1.37.4", date: "2026-11-19", title: "Graf Tkáně a kyslík", items: [
    "Úseky, kdy se tkáně nasycují a počítač GF99 neukládá, jsou šedě vyznačené; v pruhu pod grafem „GF99 --“.",
    "Čára GF High je šedá a v pruhu pod grafem se už neopakuje.",
    "Vysvětlení doplněno o Surface GF po vynoření.",
    "Drobná vylepšení Přehledu.",
  ] },
  { version: "1.37.3", date: "2026-11-19", title: "Drobnosti", items: [
    "Drobná vylepšení Přehledu.",
  ] },
  { version: "1.37.2", date: "2026-11-19", title: "Drobnosti", items: [
    "Doplněná nápověda k Přehledu.",
  ] },
  { version: "1.37.1", date: "2026-11-19", title: "Drobnosti", items: [
    "Drobná vylepšení Přehledu.",
  ] },
  { version: "1.37", date: "2026-11-19", title: "Záhlaví s názvem karty, cizí log v B&L", items: [
    "Záhlaví bez „myX –“: název karty; na Přehledu, Ponorech a v B&L „Karta · Jméno ›“ s přepínačem logů, jinde jen název.",
    "B&L v cizím logu: jeho lokality a parťáci jen pro čtení (jeho názvy, počty jeho ponorů, „→“ propojení s tvými), „To je…“ propojí jméno s tvým.",
    "DB a Nastavení vždy s tvými daty – otevřený cizí log se při vstupu zavře.",
    "Cizí Přehled bez údajů z tvé evidence výbavy (baterie v hlavě, ruční datum sorbentu, úpravy čidel).",
  ] },
  { version: "1.36.2", date: "2026-11-19", title: "Nová ikona aplikace", items: [
    "Nová ikona myX Logbook (plocha telefonu, záložka prohlížeče, logo v záhlaví), včetně varianty pro Android (maskable).",
  ] },
  { version: "1.36.1", date: "2026-11-19", title: "Přejetí po celé obrazovce", items: [
    "Swipe (např. z Varování zpět na Přehled) funguje i na prázdném místě pod obsahem.",
  ] },
  { version: "1.36", date: "2026-11-19", title: "Zátěž podle osobního základu, scrubber, solenoid", items: [
    "Zátěž: nepočítá se 3–4 min po přepnutí SP, ruční dávce O₂ a doplnění diluentu (šedě s důvodem); 1 = tvoje obvyklá úroveň z tvých ponorů; v grafu max. 4×.",
    "Nové „Zvýšená zátěž“: nad 2× obvyklé aspoň 3 min, potvrzená spotřebou O₂ z lahve (je-li k dispozici), s údajem o následném nárůstu CO₂.",
    "„Scrubber vyčerpán během ponoru“ (červeně) – „Nezapomněl jsi obnovit stack time?“.",
    "„Jen ruční doplňování O₂ – solenoid nepracoval?“ (info) i bez alarmu, když pO₂ zůstávalo pod setpointem bez dávek solenoidu.",
    "„Upouštění smyčky“ přejmenováno na „Doplnění diluentu“ (ADV, proplach, maska); „Časté…“ jen výrazně nad tvým obvyklým počtem.",
    "Chybné CO₂ čidlo: pravděpodobná příčina vlhkost / kondenzace, souvislost s předchozím a dalším ponorem.",
  ] },
  { version: "1.35", date: "2026-11-19", title: "Opravy z auditu všech ponorů, srozumitelnější grafy", items: [
    "Alarmy: konec nejpozději při dalším alarmu stejného druhu nebo když se hodnota na 1 min vrátí za práh – žádné desítky minut kvůli nepotvrzenému varování.",
    "CO₂ čidlo: hodnoty vytrvale nad 100 mbar = „Čidlo CO₂ nejspíš chybné“ (žlutě) – v grafu zůstávají (šedé pásmo), z hlášení, souvislostí a srovnání se vynechají.",
    "Tlak O₂: krátký pokles s návratem do 90 s = ruční dávka (potvrzuje dávku O₂), ne zavření lahve; opakované zavírání/otevírání = souhrn „Ruční dávkování O₂ otevíráním lahve (P)“.",
    "Varování po konci ponoru se vynechávají; potvrzení tlačítkem se páruje jen s jedním varováním.",
    "Grafy: krátké výpadky (do 2 vzorků) se přemostí; zátěž vyhlazená, úseky bez údaje šedě.",
    "Dekomprese rozdělena: graf minut (NDL, čas na zastávce, TTS, @+5) a „Tkáně a kyslík“ (GF99 s tvým GF High, CNS), s vysvětlením.",
  ] },
  { version: "1.34.14", date: "2026-11-19", title: "Klesání s vysokým SP, příčiny a odkazy do grafu", items: [
    "Klesání s vysokým setpointem: hlásí se od 3 m, pokud pO₂ následně přesáhlo 1,6 bar (od 6 m vždy); každé klesání s odkazem do grafu.",
    "Vysoké pO₂: v ose řešení i pravděpodobná příčina – klesání se SP nebo ruční dávka O₂ před nárůstem (P).",
    "„Ukázat v grafu ›“ i u přepnutí setpointu, SP mimo závěr, nízkého pO₂ při zanoření, Souvislosti CO₂ (každá epizoda), rozjetých čidel a hustého plynu (také v Událostech).",
    "Oprava: popisky značek nad grafem (např. SP 0,5 na začátku) se už neořezávají.",
  ] },
  { version: "1.34.13", date: "2026-11-19", title: "Zátěž bez vlivu výstupu", items: [
    "Zátěž a dechová práce: pokles pO₂ se opravuje o změnu okolního tlaku (při výstupu pO₂ klesá samo) – zmizí falešné špičky při výstupu; úsek od 3 m k hladině se nepočítá.",
  ] },
  { version: "1.34.12", date: "2026-11-19", title: "1:1 bez skoku, popisek Scrubber", items: [
    "Zrušení zoomu (1:1, dvojklep, Zpět) ani zavření nabídky či dialogu už neposune stránku na začátek; Zpět z Grafů vede na začátek Logbooku.",
    "Dlaždice Scrubber: dole „stáří N d“.",
  ] },
  { version: "1.34.11", date: "2026-11-19", title: "Jednotná mřížka V kostce", items: [
    "V kostce: dlaždice mají stejnou šířku i výšku, obsah se zalomí uvnitř a nepřetéká přes okraj.",
    "Scrubber na dva řádky: „7 h 00 → 5 h 25“ a pod tím „před → po · stáří“.",
  ] },
  { version: "1.34.10", date: "2026-11-19", title: "Dlaždice Scrubber", items: [
    "Detail ponoru: dlaždice „Scrubber“ – zbývá před → po ponoru · stáří náplně; časy žlutě pod nastavením (výchozí 1 h 30 min), červeně pod 30 min, stáří žlutě nad nastavením.",
    "Rámeček dlaždice i při Souvislosti CO₂ (žlutě) a Alarmu CO₂ z počítače (červeně); klepnutí otevře hlášení o CO₂.",
  ] },
  { version: "1.34.9", date: "2026-11-19", title: "Vysoké pO₂ i bez alarmu počítače", items: [
    "Detail ponoru: „Vysoké pO₂ (bez alarmu počítače)“ – červeně nad 1,6 bar, žlutě nad 1,4 bar déle než 1 min mimo deko; časy, max., hloubka, řešení a odkaz do grafu. Neopakuje se, když ve stejné chvíli běžel alarm z počítače.",
    "Oprava: za deko zastávku se bere jen pobyt v hloubce zastávky po nejhlubším bodě – dno deko ponoru už se z hlídání nevyjímá.",
  ] },
  { version: "1.34.8", date: "2026-11-19", title: "Tlačítko Zpět v telefonu", items: [
    "Detail ponoru: Zpět z Grafů / Hodnot / Událostí vede na Logbook (i po „Ukázat v grafu“); přiblížený graf Zpět nejdřív vrátí na celý ponor.",
    "Zpět zavře otevřený dialog, nabídku logů v titulku, nabídky Akce a výběr ponorů.",
    "Z hlavních záložek (Ponory, B&L, DB, Nastavení) vede Zpět na Přehled; až z Přehledu se aplikace zavře.",
  ] },
  { version: "1.34.7", date: "2026-11-19", title: "Nápověda ovládání v grafu", items: [
    "Prázdný pruh pod grafem: „Táhni: hodnoty · Roztáhni: přiblížit · Dvojklep: zpět“ (u grafů bez zoomu „Dvojklep: zrušit“).",
  ] },
  { version: "1.34.6", date: "2026-11-19", title: "Info z posuvníku pod grafem", items: [
    "Hodnoty z posuvníku se ukazují v pruhu pod grafem (nad legendou) – graf zůstává celý vidět; čas, hloubka, alarm a hodnoty řad kompaktně.",
    "Posuvník zůstane na místě i po zvednutí prstu; zrušení ✕ v pruhu nebo dvojklepnutím.",
  ] },
  { version: "1.34.5", date: "2026-11-19", title: "Každý alarm zvlášť s odkazem do grafu", items: [
    "Rozbalené varování / alarm ukáže každou situaci zvlášť (čas, délka, kroky řešení); víc než 5 situací je sbalených.",
    "„Ukázat v grafu ›“ přepne na Grafy, přiblíží situaci (±2 min), posune na příslušný graf a postaví posuvník na začátek alarmu.",
  ] },
  { version: "1.34.4", date: "2026-11-19", title: "Alarmy pO₂ červeně", items: [
    "Alarm vysokého i nízkého pO₂ z počítače během ponoru je červený (detail, tag pO₂, rámeček řádku); nízké pO₂ při setpointu 0,19 před výstupem zůstává žluté.",
  ] },
  { version: "1.34.3", date: "2026-11-19", title: "Formát časů", items: [
    "Okamžiky v ponoru jako 11′36″ (osa řešení, varování, události, popisek grafu), délky pod minutu jako „44 s“, delší 1′05″.",
    "Osa řešení: jen „alarm ztlumen“ s hodnotou.",
  ] },
  { version: "1.34.2", date: "2026-11-19", title: "Přesnější osa řešení alarmu", items: [
    "Alarmy pO₂ a CO₂: první krok „alarm spuštěn“ s hodnotou a hloubkou; „alarm ztlumen, dál na displeji“ – ztlumení problém nekončí.",
    "Konec varování: potvrzeno tlačítkem (jen při zapsaném stisku) nebo „varování zmizelo“, s údajem, zda už hodnota byla pod prahem.",
    "Délka alarmu v min:s od spuštění do zmizení varování z displeje (dřív jen do ztlumení).",
  ] },
  { version: "1.34.1", date: "2026-11-19", title: "Přepínač logu v titulku", items: [
    "Přehled: v titulku jméno aktivního logu ›; klepnutím výběr mezi mým logem a uloženými cizími logy (otevřou se jen pro čtení).",
  ] },
  { version: "1.34", date: "2026-11-19", title: "Vysoké pO₂, řešení varování, zoom grafů", items: [
    "Vlastní hlídání vysokého pO₂: žlutě nad 1,4 bar déle než 1 min mimo deko zastávky, červeně nad 1,6 bar (prahy v Nastavení → Upozornění) – pásma v grafu, dlaždice Max. pO₂, tag pO₂.",
    "Varování a alarmy z počítače mají v rozbalení časovou osu řešení: potvrzení, setpoint, ruční dávky, diluent / upuštění smyčky, lahve, OC, konec alarmu ((P) = odhad).",
    "Grafy v detailu ponoru: jemná linka profilu, zoom dvěma prsty (všechny grafy najednou, osy zůstávají, zpět 1:1 nebo dvojklepnutím), posuvník jedním prstem beze změny.",
    "Graf pO₂ a čidel: typ čidla z Výbavy, tenčí čáry, klikatelná legenda (zapnout/vypnout), legenda pásem, rozjetá čidla tyrkysově, v posuvníku info o alarmu.",
  ] },
  { version: "1.33", date: "2026-11-17", title: "Sdílení srovnání jako stránky", items: [
    "Srovnání: tlačítko ⤴ Sdílet srovnání pošle přes WhatsApp, Messenger, mail statickou stránku .html (hlavička, závěr, grafy, rozdíly) – příjemce nepotřebuje myX, otevře ji v prohlížeči i v náhledu na iPhonu.",
    "Bez ID počítačů a surových dat ponorů; grafy zjednodušené (~70 kB pro 3 potápěče); odkaz na myX v hlavičce i patičce.",
    "„Já“ se ve sdílené stránce nahradí tvým jménem (Nastavení → Sdílení; zeptá se při prvním sdílení).",
  ] },
  { version: "1.32.3", date: "2026-11-17", title: "Filtry ponorů se pamatují, křížek v hledání", items: [
    "Ponory: filtry (parťáci, hledání, hodnocení, plyny, tagy, Jen společné, výběr) a pozice v seznamu zůstanou po otevření ponoru nebo srovnání; „Vše“ u hodnocení je vynuluje.",
    "Hledání a výběr jmen / lokalit mají ✕ pro vyprázdnění.",
    "Žádné pole nenabízí automatické vyplnění (platební karty, adresy).",
  ] },
  { version: "1.32.2", date: "2026-11-17", title: "Volba sdílení a mazání cizích ponorů", items: [
    "Sdílení (⤴, výběr ponorů, Sdílet můj log) nabídne: Poslat přes… (WhatsApp, Messenger, mail – jako .txt, Chrome .db sdílet nedovolí) nebo Uložit jako .db.",
    "Cizí log: smazání jednotlivého ponoru v detailu nebo víc ponorů ve výběru; prázdný log zmizí, majitel a aliasy zůstanou.",
  ] },
  { version: "1.32.1", date: "2026-11-17", title: "Nápověda aktualizovaná", items: [
    "Nápověda (?) popisuje sdílení vybraných ponorů, výběr v seznamu, aliasy, Akce v Databázi, nové srovnání, filtr společných ponorů a výměnu baterie.",
  ] },
  { version: "1.32", date: "2026-11-17", title: "Sdílení vybraných ponorů", items: [
    "Detail ponoru: tlačítko ⤴ sdílí jen tento ponor (spojený ponor se všemi částmi); seznam ponorů: ☑ Vybrat → zaškrtnout → Sdílet. Funguje i v otevřeném cizím logu.",
    "Soubor .db ve formátu exportu Shearwater Cloud jen s vybranými ponory (záznamy beze změny) + moje lokalita a parťáci z myX; hodnocení a poznámka se nesdílí.",
    "Import stejného počítače už log nenahrazuje, ale slučuje – jednotlivé sdílené ponory a pozdější celý export dají stejný výsledek bez duplicit.",
    "Sdílený soubor nepřepíše uložený celý export pro „Sdílet můj log“.",
  ] },
  { version: "1.31.3", date: "2026-11-17", title: "Aliasy parťáků a lokalit", items: [
    "Detail ponoru → Z logů ostatních: každé jméno tučně s tlačítkem Akce – To je… (propojit s mým parťákem / lokalitou), Přidat k ponoru, Založit nového, To jsem já; u podobného jména nabídne „To je Radek Patak?“.",
    "Propojení (alias) platí pro všechny ponory, přežije aktualizaci i smazání cizího logu.",
    "B&L: v detailu parťáka a lokality karta Aliasy s možností zrušit propojení; Nastavení → Výbava → Moje aliasy.",
  ] },
  { version: "1.31.2", date: "2026-11-17", title: "Filtr společných ponorů se pamatuje", items: [
    "Filtr společných ponorů (lidé, rok, měsíc, den) a pozice v seznamu zůstanou po návratu ze srovnání; vynuluje je „Vše“ nebo zavření aplikace.",
  ] },
  { version: "1.31.1", date: "2026-11-17", title: "Přehlednější rozdíly ve srovnání", items: [
    "Rozdíly jako bloky: název přes celou šířku, pod ním hodnoty potápěčů ve sloupcích – nic nepřetéká z obrazovky.",
    "Jména potápěčů zůstávají při posouvání nahoře.",
    "Nejvyšší / nejnižší hodnota jen tenkým červeným ▲ / fialovým ▼ rámečkem.",
    "Menší písmo (oprava: řádky s výrazným rozdílem omylem dostaly 18 px), méně podstatné údaje sbalené pod „Další údaje“.",
  ] },
  { version: "1.31", date: "2026-11-17", title: "Logy ostatních, bez ID počítačů, přehlednější rozdíly", items: [
    "Databáze: „Logy ostatních“; u každého počítače jedno tlačítko Akce (majitel, hlavní počítač, To je můj počítač, Smazat), Otevřít a Srovnání zůstávají u majitele.",
    "Místo skloňovaného „buddy“ se v textech používá parťák / ostatní.",
    "ID počítače se ukazuje jen v Databázi – jinde jméno majitele, případně model (baterie: „Baterie – Petrel 3“, u dvou stejných modelů pořadí).",
    "Srovnání: nejvyšší hodnota červeně podbarvená ▲, nejnižší fialově ▼, legenda pod nadpisem, menší písmo; barvy potápěčů bez červené a fialové.",
  ] },
  { version: "1.30.2", date: "2026-11-17", title: "Výměna baterie Petrelu", items: [
    "Aplikace pozná výměnu baterie (skok procent, u NiMH skok napětí, jiný typ) a trend počítá jen od ní – po výměně už nehlásí „Baterie slábne“.",
    "Lithiová baterie se hlídá podle procent z Petrelu: pod 50 % „slábne“, pod 25 % „slabá“.",
    "V Událostech ponoru informace „Baterie vyměněna“ s napětím a procenty před a po.",
    "Tlačítko „Baterii jsem vyměnil“ u baterie Petrelu skryje upozornění do dalšího ponoru.",
  ] },
  { version: "1.30.1", date: "2026-11-17", title: "Vlastní potvrzovací dialogy", items: [
    "Potvrzení a zadání jména se zobrazují v aplikaci místo systémových oken prohlížeče (ta mohla být potlačená – tlačítka pak nic nedělala).",
    "„To je můj počítač“ ukazuje průběh přesunu.",
  ] },
  { version: "1.30", date: "2026-11-17", title: "Spojené ponory, porucha solenoidu, zarovnání srovnání", items: [
    "Víc záznamů počítače jako jeden ponor: stejné číslo v Shearwater Cloudu nebo povrchový interval do 30 min (Nastavení → Výbava); části jdou ručně oddělit nebo spojit.",
    "Spojený ponor: jeden řádek „N části“, grafy s vyznačeným pobytem na hladině, karta Části ponoru.",
    "Nové příznaky: porucha solenoidu / baterie v hlavě (P), slabá baterie (P); pojmenované obrazovky menu a info.",
    "Srovnání se zarovnává podle prvních 10 minut – kratší ponor buddyho už neposune časovou osu.",
  ] },
  { version: "1.29", date: "2026-11-17", title: "Vlastní log z víc počítačů", items: [
    "První import souboru s víc počítači se zeptá, které jsou tvoje.",
    "DB → Databáze: u logu volba „To je můj počítač“ – ponory se přesunou k tvým (i s lokalitami a buddyi z Cloudu).",
    "Nastavení → Výbava: seznam tvých počítačů, počítač jde odebrat.",
  ] },
  { version: "1.28", date: "2026-11-17", title: "Víc počítačů jednoho buddyho", items: [
    "Počítače se stejným majitelem tvoří jeden log: jedna dlaždice v DB, společný seznam ponorů, jeden účastník srovnání.",
    "Při načtení souboru s víc cizími počítači se aplikace zeptá, zda patří stejnému člověku.",
    "Ponor ze dvou počítačů současně se zobrazí jednou z hlavního počítače (volba „Nastavit jako hlavní“), se štítkem 2 počítače.",
    "Srovnání počítačů: rozdíly hloubky, pO₂, mV čidel, teploty, deko a hodin – pro hledání závady.",
  ] },
  { version: "1.27", date: "2026-11-17", title: "Nápověda a nové Nastavení", items: [
    "Ikona „?“ v záhlaví otevře Nápovědu – přehled funkcí po sekcích (import a export ze Shearwater Cloudu, sdílení, seznam, detail, co aplikace z logu vyčte, srovnání, B&L, nastavení).",
    "Nastavení rozdělené do sbalitelných sekcí; upozornění podle oblastí; synchronizace přes Worker v sekci Dev.",
    "Import přijme jakýkoli soubor (i na iPhonu) a ověří, že jde o databázi Shearwater.",
  ] },
  { version: "1.26.4", date: "2026-11-17", title: "Vzhled zapnutých filtrů", items: [
    "Zapnutý filtr má bílý rám a text bez modrého obrysu; počet pod ním se nepřekrývá.",
  ] },
  { version: "1.26.3", date: "2026-11-17", title: "Filtry s počty", items: [
    "Označení všech plynů výběr zruší (zobrazí se všechny ponory).",
    "Pod zapnutými štítky filtru je počet ponorů; u více problémů x/y (zobrazené / s daným tagem).",
  ] },
  { version: "1.26.2", date: "2026-11-17", title: "Filtr plynů a problémů, onboard ↔ externí lahev", items: [
    "Plné zobrazení: řádek filtrů – vlevo plyny (AIR, TMX, NX), vpravo problémy (pO₂, CO₂, ČIDLA, TLAK, BAT, SP); přepínače.",
    "Tagy v řádcích ponoru otevírají detail (nefiltrují).",
    "Přechod z onboard na externí lahev se rozpozná podle ustáleného tlaku – jen informace, bez tagu TLAK.",
    "Otevření / zavření onboard lahve během ponoru se nepočítá do spotřeby; v Událostech je vidět, kdy se lahev zavřela a otevřela.",
  ] },
  { version: "1.26.1", date: "2026-11-17", title: "Tagy podle kategorií", items: [
    "Tagy v seznamu ponorů = oranžová a červená varování ze záhlaví detailu, sdružená do kategorií pO₂, CO₂, ČIDLO 1 2 3, TLAK, BAT, SP; barva podle nejzávažnějšího.",
    "Klepnutí na tag vyfiltruje ponory se stejnou kategorií.",
    "Pozdní přepnutí, nenastavený vysoký setpoint a velmi hustý plyn jsou jen informace v detailu.",
  ] },
  { version: "1.26", date: "2026-11-17", title: "Varování na počítači a jejich potvrzení", items: [
    "Dekódování varování zobrazených na Petrelu: nízký tlak O₂ / diluentu, nízké / vysoké pO₂, CO₂, nízké NDL, vyřazené čidlo (P), chyba CO₂ čidla (P); ostatní jako neznámé s kódem.",
    "Události: karta „Varování na počítači“ – kdy se zobrazilo a kdy a jak bylo potvrzeno.",
    "Nízký tlak na externí lahvi jen jako informace, na onboard lahvi jako varování.",
    "Vyřazené čidlo s číslem čidla, chyba CO₂ čidla, slabá a kritická baterie v detailu ponoru.",
    "Neznámé alarmy se zobrazují s kódem.",
  ] },
  { version: "1.25.5", date: "2026-11-16", title: "Hranice pN₂", items: [
    "Max. pN₂ se zvýrazní nad 3,16 bar (END 30 m); hranice jde nastavit v Nastavení → Upozornění.",
  ] },
  { version: "1.25.4", date: "2026-11-16", title: "Seznam ponorů – plyn, tagy a hodnocení dole", items: [
    "Plné zobrazení: nahoře lokalita s hloubkou a dobou, pak buddyové s ⇄, dole plyn, tagy a hodnocení.",
  ] },
  { version: "1.25.3", date: "2026-11-16", title: "Seznam ponorů – hloubka a doba vedle sebe", items: [
    "Plné zobrazení: hloubka a doba vedle sebe ve výšce lokality a data.",
  ] },
  { version: "1.25.2", date: "2026-11-16", title: "Seznam ponorů – doladění", items: [
    "Kompaktní zobrazení: metry a minuty vždy zarovnané pod sebou.",
    "Plné zobrazení: velká hloubka a doba, tagy problémů hned za štítkem plynu.",
  ] },
  { version: "1.25.1", date: "2026-11-16", title: "Sloučená upozornění k čidlu, nový řádek ponoru", items: [
    "Upozornění ke stejnému čidlu (odchylka v ponoru + problém z historie) jsou v jednom řádku; červené má přednost.",
    "Plné zobrazení seznamu: nahoře plyn a hodnocení, celý název lokality, hloubka nad dobou, buddyové s ⇄ na vlastním řádku nad tagy.",
    "Kompaktní zobrazení: menší hodnocení a písmo, ⇄ bez zalomení.",
  ] },
  { version: "1.25", date: "2026-11-16", title: "Nízké pO₂ při zanoření a hypoxie, upozornění jen na problémy", items: [
    "Nízké pO₂ na začátku ponoru se hodnotí podle průběhu: dohánění setpointu (informace), nízké pO₂ při zanoření (varování), podezření na hypoxii – zkontroluj ventil O₂ (pO₂ pod 0,21, déle než 2 min pod 0,4, tlak O₂ 0, pO₂ při zanořování neroste).",
    "Tag Hypoxie?; alarm u hladiny a po vynoření jen jako informace; prahy v Nastavení → Upozornění.",
    "V záhlaví detailu ponoru jen varování; informace jsou v záložce Události.",
    "Pozdní přepnutí setpointu uvádí i krátké přepnutí a vrácení (do 2 min se nepočítá).",
  ] },
  { version: "1.24.9", date: "2026-11-16", title: "Párování při posunu hodin, oprava detailu lokality", items: [
    "Oprava: detail lokality padal do prázdné obrazovky.",
    "Při pádu obrazovky se ukáže hláška s tlačítky Zpět / Znovu načíst.",
    "Společné ponory se párují i při posunu hodin o hodinu (letní/zimní čas), když sedí profil.",
    "Posun o hodinu je u hodin buddyho označen.",
    "Po aktualizaci se jednou doplní buddy a lokality k nově spárovaným ponorům.",
  ] },
  { version: "1.24.8", date: "2026-11-16", title: "B&L: moje nahoře, cizí pod nimi", items: [
    "Moji buddyové a lokality jsou nahoře, karta „Z cizích logů“ pod nimi.",
    "V kartě cizích jmen je důraz na jméno, tlačítka jsou menší.",
  ] },
  { version: "1.24.7", date: "2026-11-16", title: "Reset logbooku", items: [
    "Nastavení → Data → Reset logbooku: smaže lokality, buddye, poznámky, hodnocení, rozpracované ponory, přiřazení jmen a cizí logy; ponory, čidla, baterie a nastavení zůstanou.",
    "Před resetem se stáhne záloha, záloha na Workeru se přepíše.",
    "Obnova ze zálohy funguje i po resetu.",
  ] },
  { version: "1.24.6", date: "2026-11-16", title: "Cizí logy se už nemíchají do mých dat", items: [
    "Oprava: synchronizace během otevírání cizího logu mohla uložit jeho lokality a buddye jako moje.",
    "Jednorázový úklid jmen a záznamů, které se takto dostaly do mého logbooku.",
    "B&L vždy ukazuje moje lokality a buddye; karta „Z cizích logů“ je nahoře a rozbalená.",
    "Slučování a přiřazování funguje i při otevřeném cizím logu.",
    "Po odebrání cizí DB zmizí všechny návrhy a společné ponory; zůstane jen skryté spárování.",
  ] },
  { version: "1.24.5", date: "2026-11-16", title: "Oprava propisování lokalit z logů buddyů", items: [
    "Sloučení lokalit / buddyů si zapamatuje původní název a propíše ho do společných ponorů.",
    "Lokalita a buddy z buddyho logu se propíšou i při přesné shodě s mým názvem.",
    "Jednorázové doplnění všech společných ponorů po aktualizaci.",
  ] },
  { version: "1.24.4", date: "2026-11-16", title: "Kompaktní seznam ponorů", items: [
    "Přepínač ☰ / ≡ (plné / kompaktní zobrazení) vpravo v řádku filtrů; volba se pamatuje.",
    "Kompaktní zobrazení skryje plyn a tagy, problém naznačí červený nebo žlutý rámeček řádku.",
  ] },
  { version: "1.24.3", date: "2026-11-16", title: "Sdružená upozornění v detailu ponoru", items: [
    "Opakovaná upozornění stejného typu jsou v jednom řádku s počtem (např. „Souvislost CO₂ – 10×“), jednotlivé popisy po rozbalení.",
  ] },
  { version: "1.24.2", date: "2026-11-16", title: "Diluent v seznamu, převzatá lokalita v detailu", items: [
    "V seznamu ponorů je v pravém horním rohu štítek hlavního diluentu (AIR, TMX…).",
    "Detail ponoru bez lokality zobrazí v nadpisu převzatý název z buddyho logu (kurzívou).",
  ] },
  { version: "1.24.1", date: "2026-11-16", title: "Příčina rozjetých čidel, rozbalovací upozornění", items: [
    "Rozjetá O₂ čidla se rozlišují: podezření na vlhkost (víc čidel najednou, po výstupu srovnaná) nebo na nefunkční čidlo N.",
    "Upozornění až od 3 minut rozdílu; kratší výkyvy jen podbarvené v grafu, nehlásí se ani ve srovnáních.",
    "Tagy v seznamu ponorů: Vlhkost?, Čidlo N.",
    "Upozornění v detailu ponoru: vidět je hláška, popis se rozbalí klepnutím.",
  ] },
  {
    version: "1.24", date: "16. 11. 2026", title: "Tagy ponorů a slučování",
    items: [
      "Seznam ponorů: tagy CO₂, CO₂?, pO₂ 1,6+, pO₂ nízké, Čidla pod řádkem ponoru",
      "Přiřazení lokality/buddyho z cizího logu se propíše do tvých ponorů (vždy tvůj název)",
      "Při slučování volba názvu, který zůstane",
      "Karta „Z cizích logů“ v B&L je rozbalovací",
    ],
  },
  {
    version: "1.23", date: "16. 11. 2026", title: "Rozjetá čidla a párování podle profilu",
    items: [
      "Upozornění na rozjetá O₂ čidla (rozdíl > 0,3 bar) s pomalou odezvou, podbarvené úseky v grafu pO₂",
      "Společné ponory se párují podle profilu prvních 10 minut; dříve ukončený ponor se v závěru tak označí",
      "Neurčený alarm (bit 0x20) v Událostech",
      "Filtr Ponory: „Bez buddyho“ a buddy se navzájem vypínají",
    ],
  },
  {
    version: "1.22", date: "16. 11. 2026", title: "Filtr buddyů a věrohodnost čidla CO₂",
    items: [
      "Ponory: filtr podle buddyů (všichni označení) a štítek „Bez buddyho“",
      "Kontrola věrohodnosti čidla CO₂ (oříznutá nula); nevěrohodné CO₂ se ve srovnání nehodnotí",
    ],
  },
  {
    version: "1.21.1", date: "16. 11. 2026", title: "Seznam společných ponorů",
    items: ["Řádek společného ponoru: datum a lokalita (i z logu buddyho, kurzívou), bez jmen buddyů"],
  },
  {
    version: "1.21", date: "16. 11. 2026", title: "Srovnání: lokalita, setpoint, deko",
    items: [
      "Záhlaví srovnání: název lokality, kompaktní přepínač zarovnání a odchylka hodin",
      "Mimo setpoint jen významně: pod SP o > 0,15 bar, nad SP o > 0,2 bar mimo deko (≥ 30 s); zvýšené pO₂ během deko zvlášť",
      "„bez deko“ místo pomlčky, hodnoceno jako rozdíl; nový řádek pO₂ při výstupu",
    ],
  },
  {
    version: "1.20", date: "16. 11. 2026", title: "Přehled logů a rozpoznání vlastního logu",
    items: [
      "Databáze: každý log buddyho jako dlaždice (majitel, počítač, rozsah, společné ponory) s tlačítkem Otevřít (jen čtení)",
      "Import i sdílení do myX pozná tvůj počítač – tvoje ponory se doplní, ostatní počítače jsou vždy samostatné cizí logy",
    ],
  },
  {
    version: "1.19", date: "16. 11. 2026", title: "Lokalita a buddy z logu buddyho",
    items: [
      "Ponory bez lokality ukážou lokalitu z logu buddyho (kurzívou), v detailu ji jde jedním klepnutím použít",
      "Návrh buddyů z logu buddyho k mému ponoru (bez majitele logu a bez mě)",
      "Jméno z cizího logu jde označit „To jsem já“ – pamatuje se",
    ],
  },
  {
    version: "1.18", date: "16. 11. 2026", title: "DB, filtry srovnání, jména z cizích logů",
    items: [
      "Záložka DB s podkartami Srovnání | Databáze",
      "Filtr společných ponorů podle buddyů (všichni označení), roku, měsíce a dne",
      "Buddy a lokality z cizích logů: přidat k mým nebo přiřadit k mému záznamu (zapamatuje se)",
      "Ponory s buddym otevřou rovnou srovnání všech, odkaz na detail mého ponoru",
    ],
  },
  {
    version: "1.17", date: "16. 11. 2026", title: "Přesnější srovnání",
    items: [
      "Závěr srovnání po sekcích (Dekomprese, pO₂ a setpoint, CO₂, Dýchání, Profil, Plyny) seřazených podle významu",
      "Podíl hloubky vysvětlen tím, co se opravdu liší; malý rozdíl zátěže se nerozkládá",
      "Zarovnání podle profilu hloubky (hodiny počítačů se rozcházejí), odchylka hodin u buddyho",
      "Popisky setpointu a plynu v pruhu nad grafem, bez překrývání",
    ],
  },
  {
    version: "1.16", date: "16. 11. 2026", title: "Záložka Srovnat a srovnání více potápěčů",
    items: [
      "Buddy a lokality sloučené do záložky B&L (podkarty Buddy | Lokality)",
      "Nová záložka Srovnat: společné ponory s buddyi, cizí logy, sdílení mého logu (původní export)",
      "Srovnání 3 a více potápěčů: grafy, tabulka se zvýrazněním nejvyšší/nejnižší hodnoty a závěr proti průměru skupiny",
      "Cizí log: bez čekajících ponorů, výchozí filtr jen společné ponory",
    ],
  },
  {
    version: "1.15", date: "16. 11. 2026", title: "Zátěž a dechová práce",
    items: [
      "Graf zátěže (rychlost spotřeby O₂ ve smyčce) s CO₂ a značkami upouštění smyčky",
      "Hustota plynu v grafu a ve V kostce (hranice 5,2 a 6,2 g/l), upozornění na hustý plyn",
      "Souvislosti CO₂: při námaze, při husté směsi, nebo bez nich (sorbent/smyčka)",
      "Porovnání s buddym: hustota plynu a upouštění smyčky",
    ],
  },
  {
    version: "1.14.1", date: "16. 11. 2026", title: "Setpoint podle průběhu hloubky",
    items: [
      "Pozdní přepnutí na vysoký setpoint se měří od dosažení dna (hloubka se 3 min nezvýší o víc než 3 m), ne od zanoření",
      "Nové upozornění na klesání o víc než 6 m s vysokým setpointem",
      "Hranice (5 min, 3 m, 6 m) jdou upravit v Nastavení",
    ],
  },
  {
    version: "1.14", date: "16. 11. 2026", title: "Sdílení logu do myX",
    items: [
      "Export Shearwater Cloud sdílený přes Quick Share, WhatsApp apod. → „myX“ se otevře jako cizí log",
      "Log ze stejného počítače nahradí starší, po načtení se rovnou nabídne porovnání se tvým ponorem",
    ],
  },
  {
    version: "1.13", date: "16. 11. 2026", title: "Porovnání ponorů s buddym",
    items: [
      "Cizí log jde přiřadit buddymu; počítač se pozná podle sériového čísla a příště se přiřadí sám",
      "Společné ponory: u ponoru odkaz na ponor buddyho a buddy se doplní automaticky",
      "Porovnání ponorů: grafy přes sebe, tabulka rozdílů a závěr (rozklad rozdílu v dekompresi na hloubku a pO₂)",
      "Výchozí hranice pozdního přepnutí na vysoký setpoint 5 min",
    ],
  },
  {
    version: "1.12", date: "16. 11. 2026", title: "Cizí logy, setpoint a dávkování O₂",
    items: [
      "Cizí log (export jiného potápěče) jen k prohlížení, uložený zvlášť a bez synchronizace",
      "Lokalita, buddy a poznámka ze Shearwater Cloud se převezmou při importu",
      "Ovládání počítače (stisky tlačítek) v Událostech, ruční přepnutí setpointu poznané z menu Petrelu",
      "Časová osa setpointů, upozornění na pozdní vysoký setpoint, 0,19 před výstupem",
      "Dávkování O₂: solenoid vs. ručně, barevné značky v grafu pO₂",
      "Petrel 3: CO₂ zapisované častěji než vzorky se už neztrácí (maximum v intervalu)",
    ],
  },
  {
    version: "1.11.1", date: "14. 11. 2026", title: "Sdílení aplikace",
    items: ["Sdílet aplikaci (systémové sdílení nebo zkopírování odkazu) a QR kód v Nastavení", "Skloňování „buddy“ v textech"],
  },
  {
    version: "1.11", date: "14. 11. 2026", title: "Rychlá volba a osobní odhad O₂",
    items: [
      "Pod polem Lokalita a Buddy tři nejčastější jako tlačítka",
      "Poslední ponor: lokalita na samostatném řádku, štítek EXT u externího plynu",
      "Odhad spotřeby O₂ podle tvé změřené spotřeby (l/min) z ponorů se známou spotřebou",
    ],
  },
  {
    version: "1.10", date: "14. 11. 2026", title: "Čidla podle vlastní historie, pN₂, EXT",
    items: [
      "Upozornění na čidla podle poklesu citlivosti proti vlastní historii (stárnutí / problém), všude „čidlo“ místo „článek“",
      "V kostce ve dvou sloupcích, nová dlaždice Max. pN₂ (zvýraznění nad 3,5 bar), Max. pO₂ zvýrazněné nad 1,6 bar",
      "Štítek EXT u diluentu a O₂ při externím plynu, předvyplněná lahev S80/S40",
    ],
  },
  {
    version: "1.9", date: "14. 11. 2026", title: "Spotřeba plynu",
    items: [
      "Spotřeba diluentu a O₂ z průběhu tlaku (bez úseků s externím plynem), v barech, litrech a l/min",
      "Externí lahve S80/S40 u ponoru, ruční oprava spotřeby, objemy lahví v Nastavení",
      "Zastávky v profilu spojené tenkou čarou",
      "Hláška nad scrubberem se klepnutím schová do příštího spuštění",
    ],
  },
  {
    version: "1.8", date: "14. 11. 2026", title: "Plyny a kompaktní V kostce",
    items: [
      "V kostce: dvojité dlaždice (hloubka, doba, GF / CNS, teplota, baterie start / end) a použité plyny s časem",
      "Štítky plynů AIR / TMX / NX / O₂ u nadpisu V kostce",
      "Profil ponoru: pruh použitého plynu, značka přepnutí plynu, plyn v tooltipu",
      "Dlaždice O₂ čidel znovu s „na vzduchu“",
    ],
  },
  {
    version: "1.7", date: "14. 11. 2026", title: "Detail čidla CO₂ a hláška na přehledu",
    items: [
      "Hláška nad scrubberem podle stavu čidel, baterií a scrubberu (vypnutelná v Nastavení)",
      "Detail čidla CO₂: graf maxima přes ponory, ponory s vysokým CO₂ a alarmy, kalibrace",
      "Dlaždice čidel bez zalamování, „mV“ hned za hodnotou",
    ],
  },
  {
    version: "1.6.1", date: "14. 11. 2026", title: "Listování ponory",
    items: [
      "Přejetím prstem v detailu ponoru přejdeš na další nebo předchozí ponor",
      "Pod lokalitou datum ponoru a buddy",
      "Svislá čára v profilu ukazuje začátek dekomprese",
    ],
  },
  {
    version: "1.6", date: "14. 11. 2026", title: "Alarmy z počítače a seskupená varování",
    items: [
      "Alarmy CO₂ a pO₂ z logu Petrelu: v Událostech, podbarvené v grafech a v upozorněních ponoru",
      "Okno Varování seskupuje upozornění podle objektu (čidlo, scrubber, baterie…)",
      "O₂ čidla na přehledu světle modrá, čidlo CO₂ písková",
    ],
  },
  {
    version: "1.5.1", date: "14. 11. 2026", title: "Detail ponoru",
    items: [
      "Lokalita jako nadpis pod záložkami, pod ní buddy",
      "Logbook: V kostce, profil ponoru, pak zadání lokality a buddy",
      "Graf profilu: zastávky jen tam, kde jsi na nich opravdu byl; zakázaná zóna nad stropem vyplněná",
    ],
  },
  {
    version: "1.5", date: "14. 11. 2026", title: "Čidlo CO₂",
    items: [
      "Dlaždice čidla CO₂ vedle O₂ čidel: maximum a průměr z posledního ponoru, nebo „Deaktivováno“",
      "V panelu čidel detail CO₂ a ruční zadání data a plynu poslední kalibrace",
    ],
  },
  {
    version: "1.4.1", date: "14. 11. 2026", title: "Přehlednější panely a klikatelné Celkem",
    items: [
      "Čidla a baterie v rozbalovacích panelech mají vlastní dlaždice s nadpisem v barvě stavu",
      "Dlaždice v Celkem otevírají seznam ponorů, lokalit, buddy a rekordní ponory",
      "Nejhlubší ponor zvlášť pro TMX (diluent jiný než vzduch) a AIR",
      "Parťáci přejmenováni na Buddy",
    ],
  },
  {
    version: "1.4", date: "14. 11. 2026", title: "Okno Varování a kompaktní scrubber",
    items: [
      "Všechna varování na jednom místě: ikona ⚠ v záhlaví nebo přejetí prstem doprava na přehledu",
      "Scrubber kompaktně: zbývající čas a stáří vedle sebe, barvy podle zbytku a stáří, datum výměny",
      "Čidlo za životností, které dává funkční hodnoty, je oranžové, ne červené",
    ],
  },
  { version: "1.3.2", date: "14. 11. 2026", title: "Bez fotek čidel", items: ["Odstraněny fotky čidel"] },
  {
    version: "1.3.1", date: "14. 11. 2026", title: "Přehlednější dlaždice, skutečný čas deko",
    items: [
      "Dlaždice čidel a baterií ukazují jen hlavní hodnotu a stav, podrobnosti jsou v rozbalovacím panelu",
      "Deko = čas skutečně strávený na zastávkách (nejvýš 3 m pod hloubkou zastávky); deko režim je v detailu ponoru",
      "V kartě Celkem jsou zpět Nejhlubší a Nejdelší ponor",
    ],
  },
  {
    version: "1.3", date: "14. 11. 2026", title: "Panely čidel a baterií, fotky čidel",
    items: [
      "Pod dlaždicemi čidel rozbalovací panel: stav, poslední kalibrace, upozornění ke každému čidlu, dotazy na výměnu",
      "Výměnu i vyjmutí čidla zadáš přímo v panelu, se sériovým číslem a fotkou štítku",
      "Kontrola data výměny proti logu s nabídkou opravy",
      "Prázdná pozice po vyjmutí čidla",
      "Rozbalovací panel baterií s procenty v hlavičce",
      "Nové pořadí dlaždic posledního ponoru (diluent a O₂ za sebou)",
    ],
  },
  {
    version: "1.2.2", date: "14. 11. 2026", title: "Poslední ponor přehledněji",
    items: [
      "Hloubka s průměrnou hloubkou, doba s časem na dekompresi",
      "Tlak O₂ a diluentu na začátku a na konci ponoru",
      "Všechny tři baterie v jedné dlaždici",
      "CNS jen v detailu ponoru",
    ],
  },
  {
    version: "1.2.1", date: "14. 11. 2026", title: "Drobné úpravy přehledu",
    items: [
      "Tlačítko Nový ponor je na přehledu úplně dole",
      "Doba posledního ponoru se klepnutím přepne mezi minutami a hodinami s minutami",
      "Celková doba pod vodou v hodinách a minutách",
    ],
  },
  {
    version: "1.2", date: "14. 11. 2026", title: "Baterie a nové záhlaví",
    items: [
      "Dlaždice baterií na přehledu: Petrel z logu (napětí, typ, trend) a dvě baterie v hlavě",
      "Evidence baterií v hlavě: typ, datum výměny, hodiny a ponory od výměny, historie",
      "Varování pro baterie v hlavě po nastaveném počtu hodin nebo měsíců",
      "Tlačítko ＋ v záhlaví pro nový ponor",
      "Záhlaví ve tvaru „myX – název obrazovky“",
    ],
  },
  {
    version: "1.1.1", date: "14. 11. 2026", title: "Přehlednější scrubber a čidla",
    items: [
      "Scrubber: velkým písmem zbývající čas, pod ním použitý čas, popisky u pruhu",
      "Čas scrubberu všude v hodinách a minutách",
      "Upozornění „Sorbent příliš starý“ místo „Scrubber dlouho otevřený“",
      "Dlaždice čidel s popisky: mV na vzduchu, O₂ 1 bar, výměna, stáří",
      "„Ano, zadat čidlo“ otevře rovnou formulář s předvyplněným datem",
    ],
  },
  {
    version: "1.1", date: "14. 11. 2026", title: "Čidla, scrubber a nový ponor",
    items: [
      "Přehled začíná dlaždicí scrubberu (zbývající čas, náplň, varování) a třemi dlaždicemi O₂ čidel",
      "Stav čidel z logu: citlivost v mV/bar a mV na vzduchu, pokles citlivosti, podezření na current limiting, stáří",
      "Historie čidel (výrobce, výroba, instalace, životnost, pozice) a dotaz při zjištěné výměně",
      "Poslední kalibrace odvozená z logu",
      "Tlačítko Nový ponor: poloha, lokalita a počasí se předvyplní, po importu se ponor spáruje podle času",
      "Hodnocení ponoru 👍 👎 ❗ a nový přehlednější seznam ponorů s hloubkou a časem",
      "Upozornění na baterii zvlášť pro každý počítač",
      "Počasí už není na přehledu, ukládá se k ponoru",
    ],
  },
  {
    version: "1.0", date: "13. 11. 2026", title: "První verze",
    items: [
      "Import exportu ze Shearwater Cloud přímo v telefonu (Petrel 2, X-CCR)",
      "Logbook: lokalita, parťáci a poznámka u každého ponoru, databáze lokalit a parťáků",
      "Párování lokalit se Stranami potápěčskými a počasí pro lokalitu",
      "Poloha při spuštění a nabídka nejbližší lokality",
      "Grafy ponoru: profil, pO₂ a články (mV i odvozená kalibrace), CO₂, dekomprese, tlaky, baterie, tkáně",
      "Odhad vstřiků O₂ ze skoků pO₂",
      "Upozornění: scrubber za polovinou nebo dlouho otevřený, slábnoucí baterie, vysoké CO₂",
      "Synchronizace přes Worker a záloha do souboru",
    ],
  },
];
