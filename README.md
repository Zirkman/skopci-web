# skopci-web

Skill pre AI agenta, ktorý z webu, čo sa ti páči, spraví súbor `design.md` a podľa neho potom stavia tvoje stránky. Agent web zmeria (písma, farby, veľkosti nadpisov, tlačidlá, rozmery a zaoblenie sekcií a dlaždíc, medzery medzi nimi, kde sú obrázky, pohyb pod myšou a pri posúvaní), odfotí celú stránku a všetko zapíše do jedného súboru. Ten si necháš v projekte a odkazuješ naň zakaždým, keď chceš stránku v tomto dizajne. Logo, písma, obrázky ani texty pôvodného webu nekopíruje.

Funguje v nástrojoch **Claude Code**, **OpenAI Codex** a **Google Antigravity**. Vie aj prevziať z cudzieho webu len jednu časť, napríklad pohyb tlačidiel a kartičiek, do tvojho existujúceho webu a zvyšok dizajnu nechať.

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

Otvor priečinok svojho projektu. Každú správu začni vetou „Použi skill skopci-web.“: inak si agent môže skill nevybrať a postaví stránku len podľa toho, čo o webe vie z pamäti.

**1. Raz: sprav si `design.md` z webu, ktorý sa ti páči.**

```text
Použi skill skopci-web. Sprav design.md z webu https://www.apple.com.
```

Agent web zmeria, prezrie si snímky a v priečinku projektu vytvorí `design.md`: farby, písma, veľkosti, vzory sekcií a dlaždíc, pohyb a čo z webu nekopírovať. Pri každej hodnote vidno, či je nameraná, vyčítaná zo snímky alebo odhadnutá. Namerané podklady uloží do priečinka `skopci/`, ten potom môžeš zmazať.

**2. Zakaždým, keď chceš stránku v tomto dizajne:**

```text
Použi skill skopci-web. Postav landing page pre moju kaviareň Pod Lipou podľa design.md. Otvorené máme denne 8 až 18, adresa Hlavná 1, Trnava. Ceny ani recenzie nevymýšľaj.
```

Agent stavia len podľa `design.md`. Obsah stránky (názvy, ceny, termíny, recenzie) daj agentovi ty. Čo nedostane, nechá v hranatých zátvorkách, napríklad `[cena]`.

`design.md` je obyčajný textový súbor. Môžeš ho otvoriť, prečítať a upraviť, napríklad vymeniť farbu tlačidla za svoju.

**3. Keď už máš vlastný web a chceš z iného webu len jednu časť:**

```text
Použi skill skopci-web. Pridaj do môjho webu pohyb tlačidiel a kartičiek ako má https://stripe.com. Farby a písmo nechaj moje.
```

Agent zmeria cudzí web do samostatného súboru (napríklad `design-stripe.com.md`), tvoj `design.md` neprepíše. Prevezme správanie (ako rýchlo a akým spôsobom sa veci hýbu), nie cudzie farby: tlačidlo stmavne tvojou farbou. Tvoj web zmeria pred zmenou a po nej a overí, že farby, písmo a rozloženie ostali rovnaké. Nový pohyb dopíše do tvojho `design.md`.

## Čo skill nevie

- V **OpenAI Codex** sa pri meraní webu agent opýta, či smie spustiť príkaz mimo svojho ochranného prostredia (sandboxu), lebo v ňom sa Chrome nespustí. Povoľ to. Inštaláciu v Codexe sme overili, celé meranie so schválením zatiaľ nie.

- Meria jednu stránku na jednej šírke obrazovky. Iné stránky toho istého webu môžu vyzerať inak.
- Pohyb zmeria na počítači, nie na mobile: čo robia tlačidlá a dlaždice pod myšou, čo sa objaví pri posúvaní a čo beží samo. Videá webu nepoužije, na ich miesto agent rozhýbe vlastnú kresbu.
- Niektoré weby skripty blokujú. Agent ti to povie, vyber iný web.

## Čo skript robí na tvojom počítači

Otvorí zadaný web v Google Chrome bez okna, zavrie lištu so súhlasom s cookies alebo výberom krajiny, prejde stránku, prečíta z nej štýl a uloží snímky do priečinka tvojho projektu. Nič nikam neposiela. Pri inštalácii stiahne jednu knižnicu, ktorá ovláda Chrome (`playwright-core`).

## Štýl áno, značka nie

Farby, veľkosti a rozostupy sú inšpirácia. Logo, písma, obrázky a texty patria vlastníkovi webu. Skill ich preto nekopíruje a ty ich do svojho projektu tiež nedávaj.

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
