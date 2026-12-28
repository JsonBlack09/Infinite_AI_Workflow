# Mga grupo ng account

Ang isang grupo ng account ay tumutukoy na maaaring patakbuhin ang isang gawain. Ang isang folder ng chat ay nag-oorganisa ng mga pag-uusap. Maaari mong italaga ang isang grupo sa isang folder. Tingnan ang [dalawang grupo na may 6 at 10 account](sharing.md) para sa isang kumpletong halimbawa.

## Lumikha at pumili ng isang grupo

1. Buksan ang **Mga setting → Mga koneksyon**. I-enable ang mga account, tapusin ang pag-sign in at payagan ang [Awtomatikong pagpapalit](api.md) sa mga kalahok API profile.
2. Pumili ng **Mga setting → Mga grupo → Bagong grupo**. Pumili ng isang natatanging pangalan hanggang sa 60 character. Ang mga pangalan ay kaso insensitive.
3. Magdagdag ng mga miyembro sa **Mga account** tab. Ang bawat account ay kabilang sa hindi bababa sa isang grupo. Gamitin ang **…** sa isang miyembro upang muling ayusin ito o ilipat ito sa pagitan ng mga grupo.
4. Sa ilalim ng **Paglipat**, itakda ang diskarte at ang pagkilos na gawin sa limitasyon. Pumili ng **I-save ang grupo**.
5. I-click ang **pangalan ng grupo** sa tagapili ng account upang piliin ito para sa susunod mong kahilingan. Ang icon sa kaliwa nito ay nagbabago ang stratehiya ng grupo. Tingnan ang pangalan bago magpadala. Maaari mo ring italaga ang isang grupo kapag lumilikha o nagbabago ng pangalan ng isang folder ng chat. **Walang grupo paghihigpit** ay inaalis na pagtatalaga.

![Ang Accounts tab ay nagpapakita ng anim na mga miyembro at isang menu sa bawat hilera](../../product/vscode-groups-members-0928.png)

## Pumili ng ibang grupo sa limitasyon

![Ang grupo ng pag-unlad ay gumagamit ng listahan order at maaaring ilipat sa grupo ng pagsasalin](../../product/vscode-groups-simple-0928.png)

Ang screenshot ay nagpapakita ng isang tiyak na destinasyon. Upang payagan ang lahat ng grupo ng pagbabahagi, piliin ang huling opsyon sa bawat grupo.

## Paano ang isang miyembro ay pinili

Account na maaaring simulan ngayon kumuha ng paunang-una. Sa mga ito, ang serbisyo ay mas gusto ang hindi bababa sa busy. Ang stratehiya breaks mga tugma.

| Estratehiya | Resulta |
| --- | --- |
| **Karamihan sa lingguhang quota kaliwa** | Ang pinakamataas na natitirang lingguhang porsyento ay nanalo. Parehong mga pagbabasa sundin ang listahan order |
| **Sa pagkakasunud-sunod ng listahan** | Sumunod sa grupo ng miyembro order |
| **Naka-off** | Hindi pinapayagan ang awtomatikong paglipat. Ang grupo din tumitigil nag-aalok ng mga kandidato sa iba pang mga grupo |

Sa isang bagong chat, maaaring pumili ang **Awtomatiko** sa pagitan ng mga kwalipikadong provider. Ang isang modelo ng pagpili ay maaaring paghigpitan ang provider. Ang icon sa tabi ng **Hindi na-grupo** din ang kontrol **Awtomatiko**. Piliin ang isang grupo ng malinaw na magsimula sa mga miyembro nito.

## Pagbasa ng grupo counts

![Sample quota forecast sa 0.9.31 na may apat na mga gawain sa dalawang account](../../product/vscode-account-tasks-0931.png)

**2/6** nangangahulugan na dalawang ng anim na grupo ng mga miyembro ay magagamit. Ang **2** sa tabi ng lila na icon ng tao ay nangangahulugang pareho silang abala. Sa table, E ay nagpapakita **▶ 3** at F ay nagpapakita **▶ 1** para sa isang kabuuang ng apat na mga gawain.

- **Magagamit** bilang ng mga konektado grupo ng mga miyembro na karapat-dapat para sa pag-ikot na walang kasalukuyang limitasyon, kabilang ang busy mga miyembro. Ang mga account na hiniram mula sa iba pang mga grupo ay hindi kasama.
- Ang **mga tao icon** bilang ng bawat busy account ng isang beses.
- Ang isang **asul ▶** ay nagpapakita ng mga gawain bilang para sa isang account, kabilang ang mga gawain naghihintay ng pahintulot. Ang icon at bilang ay nawawala kapag ang account ay walang ginagawa.
- **Libre** bilang ng mga magagamit na mga miyembro na walang aktibong gawain.

Ang mga pangalan ng mga ito ay nakasulat sa isang ellipsoid. I-hover ang grupo upang makita ang buong pangalan, quota, oras ng pag-reset at mga aktibong chat nito. Kapag ang lahat ay abala, [advanced na mga setting](#advanced-na-mga-setting) matukoy kung kailan ang susunod na gawain ay maaaring magsimula.

## Pag-uuri at paglipat ng mga account

Buksan ang pindutan ng account at **mag-hover sa pangalan ng grupo**. Ang pag-click sa pangalan ay pumili ng grupo para sa chat. Gamit ang keyboard, i-focus ang grupo at pindutin ang **Tab** upang maabot ang mga header ng haligi.

Ang table ay bubukas sa kanan ng listahan ng grupo, o sa kaliwa sa isang kanan-sa-kaliwa layout. Ang mga panel na makitid panatilihin ang talahanayan sa itaas o sa ibaba ng menu. Maglipat sa pagitan ng mga pangalan upang ihambing ang mga grupo. Upang ayusin o ilipat ang isang account, ilipat nang direkta sa talahanayan. Maaari mong i-cross iba pang mga pangalan ng grupo sa paraan.

![Sample quota hula sa 0.9.32 sa mga talahanayan ng account sa kanan ng listahan ng grupo](../../product/vscode-group-side-0932.png)

- **Ibalik** listahan ng mga pinakalumang kilala darating reset unang. Ang isang account na umabot ng dalawang limitasyon ay maaaring maghintay para sa parehong. Ang araw ng linggo ay lumalabas bago ang lokal na oras. I-hover ang oras para sa buong petsa.
- Mag-click sa **Ang user account**, **Plano**, **5h**, **Linggo** o **Ibalik**. Mag-click muli upang ibalik ang uri. Walang halaga ay lilitaw bilang dashes at manatili sa dulo.
- Pag-uuri ay nakakaapekto lamang sa view. Baguhin ang order ng pag-ikot sa ilalim ng **Mga setting → Mga grupo → Mga account**.

I-click ang **folder sa kaliwa ng icon provider** upang makita ang buong address at availability counts para sa iba pang mga grupo. Pumili ng isang destinasyon, **Hindi na-grupo** o **Lumikha ng grupo...**. Ang pagbabago ay agad na nai-save at ang account ay sumali sa dulo ng listahan ng destinasyon. Ang isang tumakbo gawain ay patuloy at ang chat ay nananatiling ang kanyang napili grupo.

Ang talahanayan ay nananatiling bukas para sa karagdagang mga paglipat. Habang ang picker ay bukas, **Ibalik** restores ang huling inilipat account sa orihinal na posisyon nito. I-press ang **Esc** upang isara ang listahan ng destinasyon, pagkatapos ay ang talahanayan, pagkatapos ay ang picker.

![Halimbawa ng paglipat ng account sa ibang grupo](../../product/vscode-group-move-0929.png)

Sa halimbawang ito ng hula, ang demo koneksyon ulat reset beses lamang. Ang plano at quota porsyento ay hindi kilala. Pagkatapos ng paglipat, ang button undo ay lilitaw sa tabi ng address.

![Undo restores ang nakaraang posisyon](../../product/vscode-group-undo-0929.png)

## Kapag ang grupo ay umabot sa mga limitasyon nito

Sa switching pinagana, ang piniling aksyon ay nalalapat sa sandaling ang lahat ng mga kwalipikadong mga miyembro ay umabot sa isang limitasyon. Hindi mag-trigger ng switch ang isang walang laman na grupo, error sa pag-sign in o abala lamang ang lahat ng miyembro.

| Pagkilos | Saan ang serbisyo ay tumitingin |
| --- | --- |
| **Maghintay para sa reset** | Ang orihinal na grupo pagkatapos ng isang reset |
| **Gamitin ang isang hindi nagrupong account** | Ang isang napili account o ang pagpili ng Ungrouped diskarte |
| **Gamitin ang ibang grupo** | Isang tiyak na grupo o lahat ng grupo na nagpapahintulot sa pagbabahagi |
| **Gamitin ang anumang magagamit na account** | Pagbabahagi ng mga grupo at hindi nagrupong account |

Ang bawat pinagmulan ay nag-aalok ng isang kandidato gamit ang kanyang sariling diskarte. Kung ang ilang mga kandidato kwalipikado, ang orihinal na grupo ay ihahambing ang mga ito sa pamamagitan ng load at ang sarili nitong diskarte. Kung pinangalanan mo ang isang solong pinagmulan, ang paghahanap ay nananatiling sa loob na pagpipilian kahit na kapag ito ay hindi magagamit. Tingnan ang [ano ang maaaring pumunta sa iba pang provider](rotation.md) bago paganahin ang pagbabahagi.

## Advanced na mga setting

Bagong grupo simulan sa **Advanced na mga setting** off. Ang pagbabahagi, maramihang mga gawain at parallel pagpapatupad ay pinapayagan. Ang sariling trabaho ng grupo ay walang priyoridad. Ang mga grupo na nai-save bago ang switch na ito ay umiiral ay mananatili ang kanilang mga paghihigpit sa mga advanced na setting sa. Ang pag-off nito ay nagpapatupad ng mga karaniwang patakaran. Ang pag-on muli nito ay ipagbabalik ang iyong mga naka-save na pagpipilian.

![Ang grupo ng pagsasalin ay nagbibigay-daan sa pagbabahagi at parallel na gawain at prioritizes sariling mga kahilingan nito](../../product/vscode-groups-advanced-0928.png)

Tingnan ang grupo **na nagmamay-ari ng account**. I-clear ang **Payagan ang iba pang mga grupo upang gamitin ang mga account ng grupong ito** upang itigil ang pagbibigay ng mga miyembro sa iba pang mga grupo. Sa pagbabahagi na pinapagana, **Prioritize ang mga gawain ng grupong ito** ay nagbibigay ng pending trabaho mula sa may-ari ng paunang salita. Ang ahente ay patuloy na patakbuhin ang mga gawain na nagsimula.

| Payagan ang maraming mga gawain sa isang account | Payagan ang mga gawain upang tumakbo sa parallel | Kapag ang lahat ng mga kwalipikadong miyembro ay abala |
| --- | --- | --- |
| Hindi | Nakatagong | Maghintay para sa isang libreng account nang walang pagtatalaga ng isa |
| Sa | Hindi | I-queue sa isang tiyak na account hanggang ito ay libre |
| Sa | Sa | Magsimula ng isa pang gawain kung quota at serbisyo kapasidad payagan |

Ang mga parallel chat ay maaaring i-edit ang parehong mga file. Gamitin ang hiwalay na nagtatrabaho folder o patakbuhin ang mga kaugnay na mga pagbabago sa pagkakasunod-sunod. Ang [message queue](queue.md) controls mga kahilingan sa loob ng isang chat.

## I-edit o tanggalin

I-unlink ang mga chat at folder bago tanggalin ang isang grupo. Ang pagpapatunay ng pagtanggal ay nag-iwan ng hindi nai-save na mga edit sa iba pang mga grupo sa form. Ang pagtanggal ng isang koneksyon ay inaalis din ang account nito mula sa grupo. Walang laman grupo manatili ang kanilang mga setting at ay skipped sa panahon ng [i-export](transfer.md).
