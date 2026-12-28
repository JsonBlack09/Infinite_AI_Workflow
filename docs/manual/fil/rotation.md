# Paglipat at gawain pagpapatuloy

Kapag naabot ng isang account ang limitasyon nito, awtomatikong pipiliin ng extension ang susunod na magagamit na account mula sa parehong o ibang provider at patuloy ang parehong gawain sa parehong tab. Ito ay nangangailangan ng pag-ikot upang maging enabled at isang karapat-dapat destinasyon.

## Paganahin ang awtomatikong paglipat

1. Buksan ang **Mga setting → Mga koneksyon**. Mag-sign in sa hindi bababa sa dalawang kwalipikadong account. Para sa API profile paganahin ang **Awtomatikong pagpapalit** at bigyan ang mga tool na kailangan para sa gawain.
2. Buksan ang **Mga setting → Mga grupo** at [magdagdag ng mga account sa isang grupo](groups.md). Sa ilalim ng **Paglipat**, pumili ng isang diskarte at magpasya kung ano ang mangyayari sa limitasyon. I-save ang grupo.
3. Sa tagapili ng account, i-click ang pangalan ng grupo upang gamitin muna ang mga miyembro nito. Gamitin ang icon sa tabi ng pangalan upang baguhin ang diskarte. **Naka-off** disables paglipat.
4. Tingnan ang [badyet](usage.md). Ang isang token target ay nagpapahintulot sa switching. Ang isang lingguhang porsyento ng badyet pins ang gawain sa isang account.

## Ihambing ang mga diskarte

Ang unang account ay sa kanyang limitasyon. Ang ikalawang ay may 40% lingguhang quota kaliwa at ang ikatlong ay may 75%. Pareho ay walang ginagawa at sumusuporta sa gawain.

| Estratehiya | Susunod na account |
| --- | --- |
| **Sa pagkakasunud-sunod ng listahan** | Ang ikalawang account. Ang pagpili ay naglilipat sa dulo ng listahan |
| **Karamihan sa lingguhang quota kaliwa** | Ang ikatlong account. Ito ang default para sa mga bagong chat. Mga Ties sundin ang listahan order |

Ang mga account na walang lingguhang mga pagbasa ranggo sa likod ng sinusukat na mga ito. Sa mga hindi nababasa, ang listahan order ay nalalapat. Follow-ups at mga pagbabago sa diskarte panatilihin ang kasalukuyang account. Piliin ang **Awtomatiko** muli upang pumili ng afresh. Sa switching disabled, **Awtomatiko** nagsisimula sa unang magagamit na account at nananatili doon.

## Kapag ang huling sagot na ginamit up ang quota

Ipadala ang follow-up sa parehong chat. Ang isang kwalipikadong account ay kukuha ng lugar. Kung hindi **Paghintay para sa quota** ay lilitaw sa tabi ng pending message. Iwasan ang pagpapadala ito ng dalawang beses. Sa pag-on ng awtomatikong muling pagsisimula, naghihintay ang serbisyo para sa pinakaunang kilalang reset. Sa walang reset oras, ang default na retry pagitan ay sampung minuto. Sa VS Code suriin ang `octoaiInfinite.autoResumeOnLimitReset`.

Palawakin ang **Sa limitasyon** para sa mga oras ng reset. Kung quota ay magagamit, suriin ang [tool access](api.md) at [abala account](queue.md). Ang mga quota at singil ng provider ay nalalapat pa rin.

## Ano ang susunod na agent na natatanggap

Kung hindi nagsimula ang trabaho, ang buong kahilingan ay maaaring muling subukan. Kapag muling nagsimula ang trabaho na iyong pinahintulutan, ang agent ay tinanong upang suriin ang resulta ng isang interrupted aksyon bago muling subukan ito. Ang nagtatrabaho folder at naka-save edit manatili sa lugar. Queued trabaho naghihintay para sa kasalukuyang gawain.

Ang susunod na account ay maaaring tumanggap ng iyong mga kamakailang mga mensahe, mga sagot, desisyon, file paths, code at suriin ang mga resulta. Ang serbisyo ay hindi kasama raw terminal logs at form fields na minarkahan lihim.

**Bago paganahin ang pag-ikot**, siguraduhin na ang bawat potensyal na provider ay maaaring makatanggap ng impormasyong iyon. Ang tatanggap ay maaaring makakuha ng buong pag-uusap, kabilang ang code at data na naka-paste sa karaniwang mga mensahe. Upang suriin ang konteksto sa iyong sarili bago magpadala, gamitin ang [Bagong chat na may konteksto](history.md).

## Paano gumagana ang memorya ng pag-uusap

Ang mga pagbabago sa account ay nag-iingat ng mga talakayan bago mo italaga ang anumang trabaho. Halimbawa, ang assistant ay nagmumungkahi ng dalawang pag-uuri ng mga pamamaraan. Sumagot ka “ang ikalawang isa” at magtanong kung bakit. Ang parehong mga pagpipilian, ang iyong sagot at ang tanong ay maglalakbay nang magkasama. Ang assistant ay tinanong upang sagutin ang tanong. Ang pagkilos sa isang panukala ay nangangailangan ng iyong pahintulot.

- **Mga kamakailang exchanges.** Ang extension ay nagbabasa ng mga pampublikong mensahe sa order sa kahabaan ng napili na sangay, kabilang ang assistant sagot at pampublikong sagot sa mga form. Ang isang maikling pag-uusap travels sa buong. Ang isang mas maaga pause ay maaaring lumitaw sa kanyang orihinal na lugar bago ang isang mamaya kahilingan upang ipagpatuloy.
- **Talaan** Pagkatapos ng isang tugon sa isang mahabang pag-uusap ang parehong koneksyon ay maaaring buod ng mga alternatibo, dahilan, desisyon at mga pagwawasto. Ang mga ito ay mga halimbawa ng mga token. Ang extension ay nag-iimbak ng buod at ang huling sakop na mensahe nito sa lokal. Ang susunod na update ay gumagamit na buod at kasunod na mga palitan.
- **Trabaho estado.** Kapag ang mga tool ay tumatakbo, kamakailang mga tawag isama ang kanilang mga pangalan at kung sila ay matagumpay, nabigo o magkaroon ng isang hindi kilalang resulta. File pagbabago at hindi natapos na mga hakbang ay lilitaw na hiwalay. Ang isang talakayan na walang mga aksyon ay walang trabaho seksyon.

**Ano ang nangyayari sa isang switch**

Ang isang katanungan ay nananatiling isang katanungan. Ang isang maikling “gawin ito” ay sumusunod sa panukala na ito ay tumutukoy sa. Ang mga publikong form na katanungan panatilihin ang kanilang mga pagpipilian sa order. Ang extension ay naghihintay para sa iyo upang sagutin ang isang bukas na form. Kung ang isang limitasyon ay dumating pagkatapos ng isang nakumpirma na huling sagot, ang serbisyo ay naghihintay para sa susunod na mensahe. Ang paused trabaho ay nananatiling paused. Gamitin ang stop button upang maaasahang huminto sa trabaho. Ang modelo ay interprets free-form na mga instruksiyon.

Kung ang isang limitasyon interrupts trabaho, ang susunod na agent ay tumatanggap ng impormasyon tungkol sa mga nakaraang operasyon. Tingnan ang isang hindi tiyak na resulta bago ulitin ang operasyon. Ang mga mensaheng historikal at mga buod lamang ay hindi nagpapahintulot ng mga gawain.

**Gaano karaming mga fits**

Ang serbisyo ay tinatayang laki ng teksto at nagbibigay-daan sa hanggang sa 60% ng tagatanggap ng konteksto window para sa kasaysayan at ang kahilingan. Ito ay umaalis ng espasyo para sa mga tagubilin, mga tool at ang sagot. Maaari mong tukuyin ang window para sa isang [pasadyang API](api.md). Hindi kilalang mga window default sa isang pagtatantya ng 8,192 token para sa API at lokal na modelo o 32,768 para sa iba pang mga koneksyon. Ang pagbabago ng modelo pagkatapos ng pagbubukas ng isang draft ay maaaring i-shorten mas lumang teksto muli. Ang kahilingan sa dulo ay nananatiling hindi nababago.

Sa isang biglaang limitasyon ang serbisyo ay gumagamit ng naka-save buod at bilang maraming mga kasunod na mga palitan bilang fit. Walang buod ito favors kamakailan exchanges. Ang isang napakahabang mensahe ay maaaring mai-shorten sa kanyang pagtatapos. Tingnan ang mga mahahalagang detalye sa [bagong chat draft](history.md). Pagbubukas ito ay hindi tumawag sa modelo.

Ang serbisyo ay humihiling ng isang buod sa pagitan ng mga sagot sa isang lokal na host session. Sa isang token badyet, ito ay sinusuri ang natitirang allowance at mga talaan ng paggamit iniulat ng provider. Lingguhang porsyento limitasyon, pera caps at hiwalay runtimes huwag paganahin ang background na ito kahilingan. Ang serbisyo ay hindi lumipat ng mga account upang maghanda ng isang buod.
