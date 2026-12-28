# Autopilot

Autopilot nagpapadala ng mga tagubilin sa iyong piniling modelo ayon sa iyong mga patakaran. Ito ay hindi gumagamit ng karagdagang modelo. Ang mga automated runs kumain provider quota.

## Subukan ang isang supervised run

1. Buksan ang gear sa tabi ng **Autopilot** sa isang bagong lokal na chat. Ito ay nagsisimula off. Gamitin ang **?** para sa mga halimbawa.
2. Pumili ng isang profile bago pag-edit prompt. **Mga katanungan lamang** sagot form. **Awtonomiya** din patuloy ang gawain. **Gabi** tumitigil bagong tumatakbo sa susunod na 08:00 lokal na oras.
3. Panatilihin ang mga kahilingan sa pahintulot na naka-set upang hilingin sa iyo. Para sa isang unang pagsubok, payagan ang dalawang awtomatikong tumatakbo at pumili upang maghintay kapag kailangan ng tulong. Tingnan ang mga tagubilin na ipinadala sa halip na ang iyong sagot. Halimbawa, “Gamitin ang format na nasa proyektong ito. I-stop kung kailangan mo ng access sa isang panlabas na sistema.”
4. **I-save** umaalis ang kasalukuyang posisyon switch unchanged. **I-save at paganahin** ay nagpapagana sa mga ito para sa chat na ito. Kung ang sagot ay kumpleto na, piliin ang **Magpatuloy ngayon**. Ang isang counter ng **1 / 2** ay nangangahulugan ng isang awtomatikong run na ginagamit sa labas ng dalawang.

## Tatlong independiyenteng desisyon

| Pag-set up | Epekto |
| --- | --- |
| Awtomatikong mga sagot | Nagpapadala ng iyong mga tagubilin para sa bukas at bagong form. Ang mga ordinaryong katanungan sa teksto ay mananatili sa chat |
| Pag-aplay ng pahintulot | Maghintay para sa iyo, payagan ang mga napiling verifiable operasyon o tanggihan ang mga kahilingan |
| Awtomatikong pagpapatuloy | Ipadala ang isa pang mensahe pagkatapos ng isang tugon kapag ang piniling kondisyon ay may hawak na |

Ang napili na mga aksyon ay maaaring masakop ang isang-time na basahin o edit ng mga umiiral na mga file ng proyekto na may verifiable paths. Ang mga command, nakatagong mga path, mga link at karagdagang mga pribilehiyo ay kailangan ng iyong desisyon. Ang patakaran ay nalalapat sa mga pending na mga kahilingan masyadong. Ang agent ay nananatiling mga aksyon na pinahihintulutan ng chat.

## Kapag ang isa pang turn ay nagsisimula

- **Matalinong** isinasaalang-alang `CONTINUE` at hindi natapos na mga hakbang plano.
- **Hanggang sa tapos na** patuloy hanggang `DONE`. Ang mga signal na nawawala ay maaaring magdulot ng karagdagang mga kahilingan.
- **Pagkatapos ng bawat sagot** ay maaaring magpatuloy kahit na pagkatapos ng `DONE`. Ang isang naka-queue na gawain ay tumatagal ng paunang salita kapag ang kasalukuyang isa ay nagtatapos.
- Para sa `BLOCKED`, piliin kung upang magpadala ng mga tagubilin upang subukan ang isang iba’t ibang diskarte o maghintay para sa iyong tugon. Habang naghihintay, Enter ay nagbibigay ng iyong sagot kaagad.

Ang default na patuloy na pagkaantala ay sampung segundo. Form sagot bypass ang pagkaantala. Ulitin proteksyon checks file pagbabago, command resulta, plano hakbang at sagot teksto. Maaari itong hilingin para sa isang iba’t ibang diskarte at ihinto ang sunod-sunod na mga pagtatangka nang walang progreso.

## I-stop ang isang tumakbo

Itakda ang isang kabuuang limitasyon run, isang stop oras o isang [badyet](usage.md). Ang isang tugon na sa progreso ay maaaring magtapos pagkatapos ng deadline. Panatilihin ang editor at serbisyo na tumatakbo. Windows ay maaaring maiwasan ang awtomatikong pagtulog sa panahon ng trabaho. Ang manu-manong pagtulog o pag-close ng takip ay maaaring makagambala sa trabaho. Restart VS Code stops ACP awtomatikong tumatakbo.

I-off ang switch upang hayaan ang kasalukuyang sagot matapos. **Ihinto** interrupts trabaho, disables Autopilot at pauses ang pila. Ang mga naka-save na profile ay maaaring muling gamitin sa iba pang mga chat sa workspace na ito. Panatilihin ang mga lihim sa labas ng mga prompt bilang sila ay ipinadala sa provider kapag isang patakaran fires.
