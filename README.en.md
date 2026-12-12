# Douminuo (Chrome extension v2.1.0)

[한국어](README.md) | **English**

## About
<img src="assets/readme/overview.png" alt="Douminuo running on smartnuo" style="max-width: 100%; height: auto;" />

> **Douminuo** (도우미누오) is an unofficial quality-of-life extension for [smartnuo](https://smartnuo.com) (스마트누오), a Korean-language competitive Pokémon site with a damage calculator, speed checker and team builder. It currently supports Pokémon Champions singles.
>
> <details>
> <summary>About the name</summary>
>
> 도우미 (doumi) means "helper" and is also the Korean name of the move Helping Hand. 누오 (Nuo) is the Korean name for Quagsire, smartnuo's mascot.
>
> </details>
<br>

- Power and bulk for each team member, updated as you edit
- Your Pokémon's speed tier: which base Speed values it outspeeds
- Save sets and teams to the Box and load them later
- Auto-fill your Pokémon into the damage calculator
- Copy a damage calc result as one line of text
- Type matchup charts for your team, defensive and offensive
- Copy your team or a single set as text to post elsewhere
- Copy and import Showdown text

---

## Installation

### Chrome Web Store (recommended)

Open the [Chrome Web Store page](https://chromewebstore.google.com/detail/bmgohocnliecjcefhnaakbdcfjcdmoan?utm_source=item-share-cb) and click **Add to Chrome**.
It updates automatically.

### From a GitHub release

1. Pick a version from this repository's Releases.
2. Download the attached `douminuo-x.x.x.zip` and unzip it.
3. Open Chrome's extensions page in one of two ways:
    - Type `chrome://extensions` in the address bar.
    - Click the three-dot menu (top right) → Extensions → Manage Extensions.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** (top left).
6. Select the folder you unzipped in step 2.
7. When the Douminuo icon appears, it's installed.

To update, repeat these steps with the new release zip. You can also unzip it over the old folder and click the reload button (↻) on the extension in `chrome://extensions`.

---

## Features and usage

| Feature |
|---|
| [Team Power and bulk](#team-power-and-bulk) |
| [Saving and loading sets and teams](#saving-and-loading-sets-and-teams) |
| [Damage calculator auto-fill](#damage-calculator-auto-fill) |
| [Speed tiers](#speed-tiers) |
| [Team type matchups](#team-type-matchups) |
| [Copying a calc result](#copying-a-calc-result) |
| [Showdown text import](#showdown-text-import) |
| [Set text export](#set-text-export) |
| [Settings](#settings) |

### Team Power and bulk

<img src="assets/readme/02-power-bulk-annotations.png" alt="Power and bulk on team cards" style="max-width: 100%; height: auto;" />

Shows Power after each of your Pokémon's moves, and physical and special bulk in the top-right corner of each card.

- **Power (결정력)** is a measure of offensive strength common in the Korean community. It's roughly the attacking stat × move base power × STAB × item and Ability modifiers. When a modifier only applies under a condition (weather, terrain, low HP and so on), you see both values as `(base->boosted)`.
- **Bulk (내구력)** is HP × Defense for physical bulk and HP × Sp. Def for special bulk, with item and Ability modifiers. It's shown as `physical/special`.

Hover a Power or bulk number to see the Ability and item effects behind it.

**Reading the tooltip**
1. **Power**: **기본** (base) shows effects that apply in most situations, and **조건부** (conditional) shows effects that come with conditions or limits.
2. **Bulk**: **계산 반영** (applied) shows effects that apply in most situations, and **계산 미반영(조건부)** (not applied, conditional) shows effects that come with conditions or limits.

### Saving and loading sets and teams

<img src="assets/readme/04-box.webp" alt="Box" style="max-width: 100%; height: auto;" />

Save sets (샘플) and teams (파티) to the Box and load them later.
<br>The Box holds up to 100 sets and 20 teams.

**Saving**
1. **Set:** click the **Save set (샘플 저장)** <img src="assets/readme/icons/save.svg" height="14" alt="save icon" /> icon above the Pokémon's card.
2. **Team:** click the **Save team (파티 저장)** <img src="assets/readme/icons/save.svg" height="14" alt="save icon" /> icon next to the team list (파티 리스트).

**Loading**
1. On the team page (파티), click the **Box (박스)** button in the middle of the page.
2. Pick the **Sets | Teams (샘플 | 파티)** tab at the top.
3. Click the card you want to load.

### Damage calculator auto-fill

<img src="assets/readme/01-calc-auto-fill.webp" alt="Damage calculator auto-fill" style="max-width: 100%; height: auto;" />

Puts a Pokémon from your team, or a set from the Box, into the damage calculator in one click.

**From your team**
1. Build the Pokémon you want on the team page first.
2. Go to the calculator (or speed) page.
3. Click a Pokémon in **My team (내 파티)** at the top.

**From the Box**
1. On the calculator page, click the **Box (박스)** button in the middle of the page.
2. Click the set you want.
3. Choose the attacker or defender side.

**Switching moves**
1. When you fill the attacker side from your team or the Box, that Pokémon's attacking moves appear under the move name.
2. Click a move to switch to it. If it changes between physical and special, the stat and nature cells change to match.

A defender filled this way follows the attacker's move too. When the move changes between physical and special, its stat points and nature switch to the Defense or Sp. Def values.

### Speed tiers

<img src="assets/readme/03-speed-table.webp" alt="Speed tier table" style="max-width: 100%; height: auto;" />

Shows which base Speed values your Pokémon outspeeds.

**Usage**
1. Click the **arrow** to the right of the Speed stat box to open the table.
2. See which base Speed it outspeeds against max Speed, neutral-nature max Speed and uninvested opponents (최속/준속/무보정). Hover a box to see the Pokémon around that base Speed.
3. Turn on **Ability (특성)** and **Item (도구)** at the top to apply your Pokémon's Speed-changing Ability and held item.
4. Turn on **Opponent Scarf (상대 스카프)** at the bottom to check against Choice Scarf users.
5. Click **Show speed table (스피드표 펼치기)** to see the full speed tiers for the current regulation.

### Team type matchups

<img src="assets/readme/07-party-matchup.png" alt="Team type matchups" style="max-width: 100%; height: auto;" />

See type matchups for your whole team.

**Usage**
1. On the team page, click the **Matchup (상성)** button in the middle of the page.
2. **Defense (방어):** see how many of your Pokémon are weak to or resist each type.
   <br>Types that hit many of your Pokémon are highlighted.
3. **Offense (공격):** see how many of your Pokémon can hit each opposing type combination super-effectively.
   <br>Hover a cell to see which of your Pokémon can.
   <br>Click a cell to see the Pokémon with that type combination.

### Copying a calc result

<img src="assets/readme/08-calc-result-copy.png" alt="Copying a calc result" style="max-width: 100%; height: auto;" />

Copies a damage calc result as one line of text.

**Usage**
1. Set up the attacker and defender in the calculator.
2. Click the copy <img src="assets/readme/icons/calc-copy.png" height="14" alt="copy icon" /> icon to the right of the result.

### Showdown text import

<img src="assets/readme/06-showdown-import.webp" alt="Showdown text import" style="max-width: 100%; height: auto;" />

Saves Pokémon Showdown format text to the Box as a set or a team.

**Usage**
1. Click the **Import (가져오기)** <img src="assets/readme/icons/import.svg" height="14" alt="import icon" /> button at the top right of the Box.
2. Pick the **Sets | Teams (샘플 | 파티)** tab at the top to choose what to save.
3. Paste your Showdown text and click the import button.
4. Check the preview and click **Save (저장하기)** to add it to the Box.

### Set text export

<img src="assets/readme/05-text-copy.webp" alt="Set text export" style="max-width: 100%; height: auto;" />

Copies your team or a single set as text you can paste into community posts or blogs.

**Usage**
1. **Set:** click the **Copy set (샘플 복사)** <img src="assets/readme/icons/copy.svg" height="14" alt="copy icon" /> icon above the Pokémon's card.
2. **Team:** click the **Copy team (파티 복사)** <img src="assets/readme/icons/copy.svg" height="14" alt="copy icon" /> icon next to the team list.
3. Paste it wherever you like.

Choose what goes in the text in [Settings](#settings):
- **Share URL:** paste this link into smartnuo's team page to import it back as a set.
- **Final stats (실수치):** adds each Pokémon's final stat values.
- **Power (결정력):** adds Power for each move, with held item and Ability effects applied.
- **Bulk (내구력):** adds physical and special bulk, with held item and Ability effects applied.
- **Showdown:** converts the text to Pokémon Showdown format.

### Settings

<img src="assets/readme/09-settings.png" alt="Settings window (light theme on the left, dark theme on the right)" style="max-width: 100%; height: auto;" />

- Theme: changes smartnuo's theme. Choose Light (default), Dark or System.
- Turn team Power and bulk on or off.
- Turn speed tiers on or off.
- Choose what goes in copied set text.
- Turn update notifications on or off.

**How to open**
- Team page: click the **Settings (설정)** button at the top of the middle button column.
- Calculator and speed pages: click the **Settings (설정)** button at the top of the middle button column, then **Douminuo settings (도우미누오 설정)** at the bottom.
- Click the Douminuo icon in Chrome's toolbar.

---

## Privacy and permissions

This extension does not collect or send any personal information.
All settings stay in your browser's local storage.
See [PRIVACY.md](./PRIVACY.md) for details.

---

## Bug reports and feature requests

If you run into a problem or have an idea, click the **Contact / Report (문의 및 제보)** button at the bottom of Settings, or use [this form](https://docs.google.com/forms/d/e/1FAIpQLSfA97NKxUqModwfLulTKqiBrSmnYvwPUEaMXa1__-lP5orG1Q/viewform?usp=header) (in Korean).

---

## License and disclaimer

Douminuo is an unofficial tool made by one person and is not affiliated with smartnuo or its operators.
If smartnuo changes its site, some features may stop working or work only partly, without notice.
If you share it anywhere other than the Chrome Web Store, please include the installation steps above.

The source code is public for transparency only and has no open-source license. Unless the author explicitly permits it, the author keeps all rights to the code and assets in this repository (All rights reserved).
