# Paggawa sa mga file ng proyekto

## Pumili ng folder at modelo

Gamitin ang folder control sa tabi ng bagong chat button. Magsimula sa isang walang laman na direktoryo, subfolder o Git checkout. Ang extension ay nananatiling ang subfolder na pinili mo at umaalis repository paglikha sa iyo. Pumili ng isang folder para sa bagong chat. Pagkatapos ng trabaho ay nagsisimula, ang pagbabago ng mga folder ay magbubukas ng isang hiwalay na tab at umaalis ang orihinal na gawain at draft intact.

Pumili ng isang magagamit na modelo at pag-iisip antas kung suportado. Ang mga pagpipilian ng provider ay maaaring magkaiba. Recheck pangangatwiran pagkatapos ng pagbabago ng mga modelo. Sa isang suportadong chat, `/status` ay nagpapakita ng run configuration.

## Pumili ng access

| Mode | Angkop para sa |
| --- | --- |
| **Basahin lang** | Pag-explore ng code at pagpaplano ng mga pagbabago |
| **Workspace** | Pag-edit ng proyekto na may mga kahilingan sa pahintulot para sa pagsusuri |
| **Buong access** | Trusted gawain na nangangailangan ng mga utos o mga file sa labas ng proyekto. Karaniwang prompt ay maaaring bypassed |

Sa isang lokal na Codex o Claude Code chat, gamitin ang access control sa tabi ng kahon ng mensahe o ipasok ang `/permissions read-only`, `/permissions write` o `/permissions full-access`. Pagbabago access sa panahon ng isang run interrupts ang kasalukuyang hakbang at resumes ang gawain sa mga bagong pahintulot. Ang mga naunang mga aksyon ay nananatiling nasa lugar. Resuming maaaring gamitin quota.

API profile ay may [karagdagang mga pahintulot](api.md). Sa ACP ang naka-install na programa ay kinokontrol ang pag-access. Ang Autopilot ay humahawak lamang ng mga kahilingan na aktwal na maabot ang chat.

## Halimbawa ayusin sa isang verifiable resulta

1. Gamitin ang `git status --short` sa isang pagsubok checkout upang i-record ang mga pending na mga pagbabago. Magsimula sa **Basahin lang**.
2. Magtanong “Hanapin ang CSV export function. Ipaliwanag kung ano ang mangyayari sa isang koma sa loob ng isang pangalan ng produkto at magmungkahi ng isang minimum na pagsubok.”
3. Tingnan ang plano at lumipat sa **Workspace**. Magtanong para sa isang pagsubok sa pagbabalik `Coffee, whole bean`, isang reproduction at isang ayusin. Tingnan ang iminungkahing test command hiwalay.
4. Gamitin ang `/diff` o ang editor's Git view. Tingnan na ang parsing ang CSV ay gumagawa ng isang solong patlang na naglalaman ng titik koma at na umiiral na mga pagsubok pumasa. Ihambing ang mga binago file sa hakbang isa.

Gamitin ang [chat queue](queue.md) para sa mga dependent edit sa isang checkout. Pumili ng hiwalay na nagtatrabaho folder para sa independiyenteng trabaho. I-save ang anumang mga pagbabago worktree kailangan mo bago ang pagtanggal ng isang mas lumang gawain.
