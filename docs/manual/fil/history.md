# Kasaysayan at konteksto ng chat

## Maghanap ng isang pag-uusap

Maghanap **Tagapamahala ng Sesyon** sa pamamagitan ng pamagat o kahilingan. **Aktibong chat** ay nagpapakita ng mga nagtatrabaho at naghihintay na mga gawain. **Draft** natagpuan unsent mensahe. Ang mga titulo ay mula sa unang makabuluhang kahilingan sa lokal. **Bagong Pangalan** ay nagbabago ang buong chain. **Ibalik ang pamagat** rebuilds ang pangalan na walang modelo quota. Gamitin ang mga folder upang ayusin ang mga chat at [grupo ng account](groups.md) upang piliin ang mga nagtatrabaho sa mga ito.

**Lokal** ay nagpapakita ng mga gawain ng mga naka-install na mga ahente at lokal na server chat. **Cloud** ay nagpapakita ng panlabas na API, VS Code modelo at magagamit na Claude Code kasaysayan. Switching listahan ay hindi mag-upload ng mga file ng proyekto. Sa isang compatible Claude Code extension, i-refresh ang kasaysayan ng cloud nito para sa read-only access. Ito ay nananatiling sa memorya hanggang sa ang window ay sarado.

## Muling gamitin ang isang prompt

I-click sa kahon ng mensahe ng isang ahente o modelo chat.

1. I-press ang **↑** upang i-recall ang iyong huling ipinadala prompt. I-press ito muli upang pumunta sa karagdagang pabalik.
2. I-press ang **↓** upang ilipat sa harap. Isang higit pang pindutin pagkatapos ng pinakabagong prompt restores ang iyong draft at kursor posisyon.
3. Upang magpadala ng isang prompt muli, i-edit ito kung kailangan at pindutin ang **Enter**. Ang mga arrow hindi magpadala ng isang mensahe. Ang orihinal na mananatili sa pag-uusap.

Sa isang multiline mensahe, **↑** recalls isang prompt sa unang linya at **↓** gumagalaw pasulong sa huling linya. Ito ay kinabibilangan ng mga linya na wrap upang umangkop sa window. Ang mga ito ay mga karaniwang uri ng mga kursor.

Ang bawat chat ay may sariling kasaysayan. I-save ang mga prompt ay mananatiling magagamit pagkatapos ng isang restart, kabilang ang mga mula sa mas maaga bahagi ng parehong gawain. Ang Recall ay nagdadala ng text lamang. I-attach muli ang anumang mga file na kailangan mo. Ang mga hindi naisumite na draft ay nakatira sa memorya habang bukas ang tab.

## Bumalik sa isang nakaraang bahagi

![Halimbawa na nagpapakita ng bahagi apat sa itaas ng tatlong mas maaga chat](../../../media/marketplace-chat-tree.png)

Pagkatapos ng tatlong switch, bahagi ng apat ay sa tuktok. Ang tatlong mas maagang chat ay lilitaw sa ibaba, pinakabago una. Ang paghahanap ay natagpuan ang mga nasira na bahagi. Piliin ang **Magbukas ng kasalukuyang chat** sa ibaba ng isang mas maaga bahagi upang bumalik. Ihambing ang kanilang [mga istatistika](usage.md).

Sa mahabang mga tugon, i-click ang naka-pin na kahilingan sa tuktok upang basahin ito nang buo. Ang mga arrow sa kanang ilipat sa pagitan ng mga kahilingan. Ang counter ay magbubukas ng isang listahan na may paghahanap mula sa sampung load na mga kahilingan sa susunod. I-copy ang isang code block o talahanayan sa kanyang sarili, o gamitin ang **I-copy ang teksto** sa ilalim ng sagot para sa buong Markdown mensahe.

## Bagong chat na may konteksto

Piliin ang **⋯ → Bagong chat na may konteksto** sa nais na hilera. Maaari mong piliin ang isang mas maaga bahagi nang hindi pagbubukas nito.

![Chat hilera menu sa VS Code](../../product/vscode-chat-context.png)

Tingnan ang konteksto ng pag-uusap sa bagong tab at ang kopya ng draft na teksto mula sa isang bukas na chat. Alisin ang hindi nais na mga detalye, suriin ang folder, mga pahintulot at account, at magdagdag ng mga attachment muli. Ang modelo ay tumatanggap ng teksto kapag ipinadala mo ito. Ang hiwalay na chat ay nagsisimula nang walang orihinal na queue at worktrees. I-copy ang mahalagang drafts bago reload ang window.

Ang draft ay nag-iingat ng mga speaker at order ng mensahe. Kung nakikita mo ang “ikalawang pagpipilian”, suriin na ang nakaraang sagot ay kasama ang listahan ng mga pagpipilian. Para sa isang mahabang talakayan suriin ang [buod at kamakailang exchanges](rotation.md).

## I-delete ang isang bahagi o isang chain

[I-export ang pag-uusap](transfer.md) at i-save ang kapaki-pakinabang worktree edit unang. Sa kasalukuyang chat, **⋯ → Tanggalin** ay nagpapakita ng bahagi ng bilang. Kasama sa pagtanggal ng lahat ng bahagi ang mga na-collapse na chat. Pagtanggal ng isang mas maaga hilera ay nakakaapekto lamang na bahagi. Tingnan ang bilang bago kumpirmahin.
