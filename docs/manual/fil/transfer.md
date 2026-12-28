# Pag-export, pag-import at privacy

## Pumili ng tamang file

| Layunin | Pagkilos | Hindi kasama |
| --- | --- | --- |
| Ilipat ang mga account at kagustuhan | Eksport at import `.octoai` o JSON | Chat, token, password at API key |
| Magpanatili ng isang mababasa na pag-uusap | Mag-export ng chat sa Markdown o JSON | Mga nilalaman ng attachment at mga log ng tool |
| I-preserve ang sign-in bago mag-update | Gumawa ng isang hiwalay na protektado backup at pagsubok na pagpapanumbalik | Kahit password-protected na mga setting exports isama ang data ng sign-in |

## Maglipat ng mga kagustuhan

1. Sa isang pinagkakatiwalaang workspace, buksan ang **☰ → Magbukas ng mga setting → Pag-export**. Ang mga control ay lilitaw sa header, bilang mga arrow sa makitid panel.
2. Pumili ng mga account, provider at modelo default, awtomatikong resume at anumang Autopilot profile na gusto mo. Suriin ang mga label at tagubilin para sa pribadong impormasyon.
3. Pumili ng isang password-protected `.octoai` file. I-imbak ang password nang hiwalay. Mababasa JSON ay angkop lamang kapag ikaw ay kontrolin ang access sa mga nilalaman.
4. Sa destinasyon piliin ang **Mag-import** at suriin ang mga karagdagan at mga pagbabago. Ang mga umiiral na account ay panatilihin ang kanilang mga order at mga setting. Ang mga bagong Autopilot profile ay lilitaw na hindi nagagamit sa workspace na ito.
5. Buksan ang **Mga koneksyon → Mag-sign in** para sa bawat bagong account. Muli ipasok ang protocol, endpoint, modelo at susi sa Model API setting. Suriin ang mga pahintulot at patakbuhin ang isang [maikling pagsubok](start.md) habang ang orihinal na pag-install ay magagamit pa rin.

## Ilipat ang mga grupo ng account

Pumili ng bawat miyembro ng bawat grupo. Kung A ay gumagamit ng B, isama ang lahat ng B pati na rin. Ang mga bahagyang at walang laman na grupo ay skipped. Pag-export ng mga setting ng modelo nag-iisa ay hindi kasama ang mga grupo. Import skips grupo na salungatan sa pamamagitan ng pangalan, ID o pagiging kasapi sa isang naka-save na grupo. I-verify ang aksyon sa limitasyon at muling italaga ang mga grupo sa mga folder ng chat.

## Mag-save ng isang pag-uusap

Pumili ng **⋯ → Mag-export ng Chat…** sa hilera ng chat. Pumili ng isang bahagi o ang buong chain. Ang file ay kasama ang mga kahilingan, tugon, timestamps at mga pangalan ng attachment. Chat JSON ay hindi maaaring mai-import bilang mga setting. Alisin ang pribadong data at code bago magbahagi ng file.

## Saan nakatira ang data

Ang serbisyo ay nag-iimbak ng [buod ng mas maaga mga mensahe](rotation.md) at ang ID ng huling mensahe na sakop nito sa database ng chat. Mga setting exports isama ang parehong.

Ang mga koneksyon sa teksto ay kabilang sa iyong VS Code profile. Ang kanilang mga key at browser credentials gamitin SecretStorage. Teksto at ACP kasaysayan ay depende sa workspace. Ang mga serbisyo ay nag-iimbak ng mga pag-uusap, queues at mga istatistika sa lokal na SQLite. Ang pag-sign-in ay maaaring depende sa sistema ng tindahan ng kredensyal at hiwalay na CLI profile. Ang mga in-memory drafts ay maaaring mawala kapag ang view ay sarado.

Upang mapanatili ang pag-sign-in sa panahon ng isang upgrade, mag-back up nang hiwalay ng listahan ng account, mga patakaran sa koneksyon at mga materyales sa pag-authenticate na naaangkop sa bawat paraan ng pag-login. Protektahan ang backup, i-excluse ang mga pag-uusap at pagsubok na pagpapanumbalik sa labas ng trabaho profile. Panatilihin ang orihinal na pag-install intact kung ang pag-verify ay nabigo. Maaaring kailanganin ng bagong sign-in ang mga revoked na session.
