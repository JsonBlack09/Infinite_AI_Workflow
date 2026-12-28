# Dalawang grupo na may 6 at 10 account

Dalawang grupo ay maaaring makatulong sa bawat isa nang walang isang karagdagang pahintulot hakbang. Sa **Advanced na mga setting** off, pagbabahagi ay pinapayagan na.

## I-set up ang magkasamang access

Buksan ang bawat grupo sa ilalim ng **Mga setting → Mga grupo**. Tingnan ang mga setting na ito sa **Paglipat** tab at i-save ang bawat grupo.

| Pag-set up | Grupo A | Grupo B |
| --- | --- | --- |
| Mga miyembro | A1…A6 | B1…B10 |
| Awtomatikong paglipat | Karamihan sa lingguhang quota kaliwa | Karamihan sa lingguhang quota kaliwa |
| Kapag ang grupo ay umabot sa mga limitasyon nito | Gamitin ang anumang magagamit na account | Gamitin ang anumang magagamit na account |
| Advanced na mga setting | Hindi | Hindi |

Pumili ng **A** sa chat. Ipagpalagay na ang lahat ng mga miyembro ay naka-sign in, suportado ang mga tool na kailangan ng gawain at ay ang tanging mga account na magagamit. Iwan ang lingguhang porsyento ng badyet off.

1. Habang A ay may isang karapat-dapat na miyembro na may quota, A ay gumagamit ng sarili nitong mga account. Mas quota sa B nag-iisa ay hindi mag-trigger ng isang switch.
2. Kapag ang lahat ng anim na account maabot ang kanilang mga limitasyon, B ay nag-aalok ng isang miyembro. Sa mga katulad na busy account na may mga pagbabasa, B picks ang pinakamataas na porsyento ng lingguhang quota kaliwa.
3. Kahit na ang lahat ng sampung mga miyembro ay abala, isang angkop na miyembro ng B na may quota ay maaaring magsimula ng isa pang gawain sa parallel, sa ilalim ng kapasidad ng serbisyo.
4. Kung quota A ay reset mid-task, ang tumatakbo na gawain ay nananatili sa B. Ang susunod na kahilingan ay maaaring bumalik sa A. Ito ay gumagana sa parehong direksyon.

**Gumagana halimbawa.** Sa pantay na load at walang lingguhang mga pagbasa, isang pagsubok server ibabalik HTTP 429 para sa bawat miyembro ng orihinal na grupo. A1 → … → A6 → B1 · B1 → … → B10 → A1. Aktibong order ay nag-iiba sa availability, load at quota pagbabasa.

## Baguhin ang isang direksyon

Ang aksyon sa limitasyon control kung saan ang grupong ito ng trabaho ay maaaring pumunta. Ang pagbabahagi ay kumokontrol kung ang iba pang mga grupo ay maaaring gumamit ng mga miyembro ng grupong ito.

| Bago mula sa unang setup | Maaaring gamitin ng A ang B? | Maaaring gamitin ng B ang A? |
| --- | --- | --- |
| Panatilihin ang mga unang setting | Oo | Oo |
| Itakda B sa **Maghintay para sa reset** | Oo | Hindi |
| Payagan ang mga advanced na setting sa B at huwag paganahin ang pagbabahagi doon | Hindi | Oo |
| Itakda ang parehong sa **Maghintay para sa reset** | Hindi | Hindi |

Ang talahanayan na ito ay umaangkop sa isang aktibong diskarte sa parehong grupo. Pagpili **Naka-off** sa ilalim ng **Awtomatikong paglipat** sa B stops B mula sa nag-aalok ng isang kandidato at mula sa paglipat ng awtomatikong sa A.

## Limitahan ang saklaw

- **Lamang A at B.** Ang malawak na pagpipilian ay maaaring isama ang isang hinaharap na ikatlong grupo o hindi nagrupong mga account. Itakda ang **Gamitin ang ibang grupo** sa bawat isa at pumili ng iba pang mga sa pamamagitan ng pangalan.
- **Lahat ng mga ito ay mga grupong ito.** Piliin ang **Maghintay para sa reset** at huwag paganahin ang pagbabahagi sa advanced na mga setting. Magtalaga ng partikular na grupong ito sa chat. **Awtomatiko** ay may isang mas malawak na saklaw.
- **Ibahagi, isang gawain sa isang oras.** Sa pagmamay-ari ng grupo, payagan ang maraming mga gawain at malinaw na ang nested parallel na opsyon. I-clear ang parehong kung gusto mo ring maiwasan ang pagtatalaga ng isang naghihintay na gawain sa isang partikular na account.

## Kung naghihintay ang chat

Tingnan ang [pagpili ng account](groups.md) at [I-save ang mga kasalukuyang kaganapan bilang](queue.md). Ang isang abala account, isang nabigo login at nawawala tool pahintulot ay hiwalay na mga isyu. Kung ang lahat ng mga kwalipikadong quota ay naubos, suriin ang [awtomatikong resume](rotation.md). Ang isang buod ng iyong trabaho ay maaaring maabot ang ibang provider.
