# Pag-troubleshoot

Buksan ang kasalukuyang bahagi ng chat. Tingnan ang estado nito, account at huling nakumpleto na aksyon. Sa VS Code buksan ang **Mag-navigate → Output → Infinite AI Workflow**. Bago muling subukan ang isang utos, suriin ang mga epekto nito sa mga file o log.

## Mga problema sa koneksyon at sagot

| Sintomas | Tingnan at susunod na hakbang |
| --- | --- |
| Walang **Mga grupo** seksyon | Tingnan ang iyong bersyon at [i-update ang extension](start.md) |
| Commands nawawala o serbisyo ay hindi nagsisimula | Tingnan ang aktibong profile, pinagkakatiwalaang folder, VSIX platform at startup log. I-save ang trabaho bago i-restart ang lahat ng mga window |
| Model na nawawala | Tingnan ang estado ng koneksyon, sign-in at modelo ng access sa profile na ito. Para sa isang lokal na server check [port at pagkatuklas](connections.md) |
| Kailangan ng isang lokal na window ang pag-sign in | Sa SSH, WSL o mga lalagyan, gamitin ang isang lokal na VS Code window para sa browser login |
| Agent executable nawawalang | Suriin ang [pangalan ng programa](reference.md) at extension host PATH. I-restart ang editor pagkatapos ng pag-install |
| Model tugon nang hindi nakikita ang proyekto | Tingnan ang folder, chat mode, [Pahintulot ng file](api.md) at modelo ng tool na suporta |
| HTTP 401 o 403 | Tingnan ang login, susi at access sa na partikular na modelo |
| HTTP 404 | Tingnan ang base URL, bersyon prefix at protocol. Iwasan ang pagdaragdag ng operasyon path dalawang beses. Enter isang manual modelo ID kung pagkatuklas ay nabigo |
| HTTP 429 | Tingnan ang oras ng pag-reset, iba pang mga kwalipikadong account at limitasyon ng pagkilos. Ang simpleng text chat na lamang ay hindi nagpapagana ng pag-ikot |

## Walang switch ng account

1. Tingnan na ang diskarte ay pinagana at walang porsyento ng badyet ay aktibo. Para sa API account suriin ang pag-ikot at access sa dati na ginagamit na mga tool.
2. Suriin ang lahat ng mga karapat-dapat na mga miyembro ng grupo ay sa isang limitasyon. Ang mga busy account at mga problema sa pag-login ay may iba't ibang mga lunas.
3. Tingnan ang [pagbabahagi ng mga direksyon](sharing.md). Tingnan ang aksyon ng grupong humihingi, pagkatapos ay ang estratehiya ng grupong nagmamay-ari at setting ng pagbabahagi. Ang pagpili ng isang tiyak na pinagmulan ay nananatiling na hangganan.
4. Kung quota bumalik habang ang iba pang mga account ay gumagana, hayaan ang kasalukuyang gawain tapusin. Tingnan kung aling account ay tumatagal ng susunod na kahilingan.

## Nag-stalls o nawawala ang chat

Tingnan ang [Pila](queue.md), bukas na mga pagbabago, [mga tanong](questions.md), mga pahintulot, badyet at [ihinto ang mga kondisyon](autopilot.md). Para sa **Paghahatid hindi nakumpirma** basahin ang kasaysayan unang. Para sa isang nawawalang chat suriin ang profile, workspace, filter, **Lokal** o **Cloud** listahan at collapsed bahagi. Mag-iwan ang database na walang laman.

## Mag-ulat ng isang problema

Sa isang [ulat ng bug](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), isama ang OS at architecture, IDE at extension bersyon, paraan ng pag-install, uri ng koneksyon, mga hakbang, inaasahan at aktwal na mga resulta. Mag-attach ng isang nalinis na talaan ng log na walang mga detalye ng account, code, URL ng sign-in o mga key.

[Mag-ulat ng isang vulnerability nang pribado](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Mga talakayan](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Suportahan ang may-akda sa pamamagitan ng Tribute](https://web.tribute.tg/d/Xmp). Ang mga donasyon ay opsyonal at hindi nagbibigay ng lisensya sa organisasyon.
