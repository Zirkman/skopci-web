# skopci-web

Skill pre AI agenta, ktorý zo súčasného webu tvojej firmy spraví súbor `design.md`: dizajnový manuál, podľa ktorého potom agent stavia nové stránky, landing pages či podstránky tak, aby ladili s tým, čo už máš. Agent web zmeria (písma, farby, veľkosti nadpisov, tlačidlá, rozmery a zaoblenie sekcií a dlaždíc, medzery medzi nimi, kde sú obrázky, pohyb pod myšou a pri posúvaní), odfotí celú stránku a všetko zapíše do jedného súboru. Ten si necháš v projekte a odkazuješ naň pri každej ďalšej stránke.

Druhé použitie: keď sa ti na inom webe páči nejaký prvok, napríklad ako sa hýbu kartičky, agent ho prevezme do tvojho webu v tvojich farbách a zvyšok dizajnu nechá.

Funguje v nástrojoch **Claude Code**, **OpenAI Codex** a **Google Antigravity**.

## Čo potrebuješ

- jeden z troch nástrojov vyššie,
- **Node.js** 18 alebo novší (https://nodejs.org, tlačidlo LTS),
- prehliadač **Google Chrome**,
- **git** (na Macu sa ponúkne sám pri prvom použití, na Windowse https://git-scm.com).

**Skill** je návod pre AI agenta, ktorý si agent prečíta, keď ho potrebuje. Tento skill má aj malý program (skript), ktorý web otvorí v Chrome bez okna a zmeria ho.

## Inštalácia

Otvor svoj nástroj, skopíruj text z poľa pre svoj nástroj, vlož ho ako správu a odošli. Agent skill stiahne a nainštaluje. Keď sa spýta na povolenie spustiť príkaz, povoľ ho.

**Claude Code**

```text
Nainštaluj mi skill skopci-web z https://github.com/Zirkman/skopci-web. Stiahni repo (git clone --depth 1) do dočasného priečinka, skopíruj z neho priečinok skills/skopci-web do ~/.claude/skills/skopci-web (ak tam už je, nahraď ho), v ňom spusti npm install a over, že príkaz node ~/.claude/skills/skopci-web/scripts/skopci.mjs bez argumentu vypíše riadok s textom Usage. Dočasný priečinok potom zmaž a povedz mi, či sa to podarilo.
```

**OpenAI Codex**

```text
Nainštaluj mi skill skopci-web z https://github.com/Zirkman/skopci-web. Stiahni repo (git clone --depth 1) do dočasného priečinka, skopíruj z neho priečinok skills/skopci-web do ~/.agents/skills/skopci-web (ak tam už je, nahraď ho), v ňom spusti npm install a over, že príkaz node ~/.agents/skills/skopci-web/scripts/skopci.mjs bez argumentu vypíše riadok s textom Usage. Dočasný priečinok potom zmaž a povedz mi, či sa to podarilo.
```

**Google Antigravity**

```text
Nainštaluj mi skill skopci-web z https://github.com/Zirkman/skopci-web. Stiahni repo (git clone --depth 1) do dočasného priečinka, skopíruj z neho priečinok skills/skopci-web do ~/.gemini/config/skills/skopci-web (ak tam už je, nahraď ho), v ňom spusti npm install a over, že príkaz node ~/.gemini/config/skills/skopci-web/scripts/skopci.mjs bez argumentu vypíše riadok s textom Usage. Dočasný priečinok potom zmaž a povedz mi, či sa to podarilo.
```

Po inštalácii začni v nástroji novú konverzáciu, aby skill načítal.

## Použitie

Otvor priečinok svojho projektu a napíš agentovi po svojom, čo chceš. Agent si skill vyberie sám. Keby ho predsa nevybral a začal stavať len podľa toho, čo o webe vie z pamäti, napíš mu: „Použi skill skopci-web.“

**1. Raz: sprav si `design.md` zo svojho webu.**

```text
skopči web https://www.vasafirma.sk
```

Agent web zmeria, prezrie si snímky a v priečinku projektu vytvorí `design.md`: farby, písma, veľkosti, vzory sekcií a dlaždíc, tlačidlá a pohyb. Pri každej hodnote vidno, či je nameraná, vyčítaná zo snímky alebo odhadnutá. Namerané podklady uloží do priečinka `skopci/`, ten potom môžeš zmazať.

**2. Zakaždým, keď potrebuješ novú stránku:**

```text
Postav landing page pre nový produkt podľa design.md. Produkt: [názov], pre koho: [komu je určený], hlavné tlačidlo vedie na [adresa]. Ceny ani recenzie nevymýšľaj.
```

Agent stavia len podľa `design.md`, takže nová stránka vyzerá ako zvyšok webu. Obsah (názvy, ceny, termíny, recenzie) daj agentovi ty. Čo nedostane, nechá v hranatých zátvorkách, napríklad `[cena]`.

`design.md` je obyčajný textový súbor. Môžeš ho otvoriť, prečítať a upraviť. Keď sa dizajn webu zmení, sprav ho znova.

**3. Inšpirácia z iného webu: len jedna časť do tvojho dizajnu.**

```text
Pridaj do môjho webu pohyb kartičiek a tlačidiel ako má https://stripe.com. Farby a písmo nechaj moje.
```

Agent zmeria druhý web do samostatného súboru (napríklad `design-stripe.com.md`), tvoj `design.md` neprepíše. Prevezme správanie (ako rýchlo a akým spôsobom sa veci hýbu), nie cudzie farby: tlačidlo stmavne tvojou farbou. Tvoj web zmeria pred zmenou a po nej a overí, že farby, písmo a rozloženie ostali rovnaké. Nový prvok dopíše do tvojho `design.md`.

Z cudzieho webu sa preberá len štýl: veľkosti, rozostupy, pohyb. Logo, písma, obrázky a texty patria jeho vlastníkovi. Skill ich nekopíruje a ty ich do svojho webu tiež nedávaj.

## Čo skill nevie

- V **OpenAI Codex** sa pri meraní webu agent opýta, či smie spustiť príkaz mimo svojho ochranného prostredia (sandboxu), lebo v ňom sa Chrome nespustí. Povoľ to. Inštaláciu v Codexe sme overili, celé meranie so schválením zatiaľ nie.

- Meria jednu stránku na jednej šírke obrazovky. Iné stránky toho istého webu môžu vyzerať inak.
- Pohyb zmeria na počítači, nie na mobile: čo robia tlačidlá a dlaždice pod myšou, čo sa objaví pri posúvaní a čo beží samo. Videá webu nepoužije, na ich miesto agent rozhýbe vlastnú kresbu.
- Niektoré weby skripty blokujú. Agent ti to povie.

## Čo skript robí na tvojom počítači

Otvorí zadaný web v Google Chrome bez okna, zavrie lištu so súhlasom s cookies alebo výberom krajiny, prejde stránku, prečíta z nej štýl a uloží snímky do priečinka tvojho projektu. Nič nikam neposiela. Pri inštalácii stiahne jednu knižnicu, ktorá ovláda Chrome (`playwright-core`).

## Bez agenta, len s chatom

Ak máš len chat (claude.ai, ChatGPT), sprav to ručne:
1. Otvor web v Chrome a zavri lišty, ktoré ho prekrývajú.
2. Otvor konzolu: Mac Cmd + Option + J, Windows Ctrl + Shift + J.
3. Skopíruj celý obsah súboru [`skills/skopci-web/scripts/meraj-styl.js`](skills/skopci-web/scripts/meraj-styl.js), vlož ho do konzoly a stlač Enter. Ak Chrome vloženie nedovolí, napíš `allow pasting`, stlač Enter a vlož ho znova. Ak sa hodnoty neskopírujú do schránky, napíš `copy(__styleTokens)` a stlač Enter.
4. Sprav snímku celej stránky: v konzole stlač Cmd + Shift + P (Windows Ctrl + Shift + P), napíš `full size` a vyber **Capture full size screenshot**.
5. V chate pripoj súbor [`design-template.md`](skills/skopci-web/design-template.md) a snímku, vlož namerané hodnoty a napíš: „Sprav z toho design.md podľa šablóny.“ Hotový `design.md` si ulož a ďalej ho používaj ako v bode 2 vyššie.

Tento postup je pomalší a nie je otestovaný tak ako skill.

## Licencia

MIT, pozri [LICENSE](LICENSE).
