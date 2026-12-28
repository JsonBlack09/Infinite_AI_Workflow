# Custom API at mga pahintulot

Buksan ang **Mga setting → Mga koneksyon → Magdagdag ng koneksyon → I-customize API**. Para sa isang kilala na serbisyo, gamitin ang **Cloud provider** at suriin ang [katalogo](catalog.md). Suriin ang operator at domain bago ang pagpasok ng isang susi. Maaaring singilin ng provider ang mga kahilingan.

## Punan ang koneksyon

1. Pumili ng isang kilala label. Itakda ang API format upang tumugma sa server.
2. Enter ang base URL sa kanyang bersyon prefix. Ang extension ay nagdaragdag ng operasyon path. Ang talahanayan ay gumagamit ng isang halimbawa domain.
3. Enter ang modelo ID o pumili ng **I-load ang mga modelo provider**. Ilagay ang key sa API key field. Panatilihin ang mga kredensyal at mga parameter ng query sa labas ng URL. Remote server ay nangangailangan ng HTTPS. Ang mga lokal na host ay maaaring gamitin ang HTTP nang walang isang susi.
4. I-save ang koneksyon at magpadala ng maikling mensahe nang walang pribadong data. Ang unang kahilingan ay suriin ang modelo access. Kung ang modelo pagkatuklas ay nabigo, subukan ang eksaktong modelo ID manwal.

Paganahin ang pag-ikot o agent pahintulot ay nagpapakita **Laki ng konteksto sa mga token (opsyonal)**. Gamitin ang buong window dokumentado sa pamamagitan ng modelo provider, mula sa 1,024 sa 10,000,000 token. Iwan ito blank kung hindi kilala. Ang setting na ito ay tumutulong sa serbisyo [laki ng kasaysayan ng pag-uusap](rotation.md).

| Format | Base | Resulta ng path |
| --- | --- | --- |
| OpenAI Pagkumpleto ng Chat | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Mga Tugon | `https://example.com/v1` | `/v1/responses` |
| Ang mga Mensahe ng Anthropic | `https://example.com/v1` | `/v1/messages` |

## Magkaloob lamang ng access na kailangan mo

Ang mga bagong koneksyon ay nagsisimula bilang text chat. Tingnan ang **… → Mga pahintulot** sa koneksyon. Ang mga mas lumang profile ay maaaring panatilihin ang mga nakaraang grants.

![Ang isang demo profile ay nagbibigay-daan sa pag-ikot at proyekto ng mga file na may mga utos na hindi gumagana](../../product/connections/vscode-permissions.png)

| Pahintulot | Ano ang mga pagbabago |
| --- | --- |
| **Awtomatikong pagpapalit** | Ang profile na ito ay maaaring magpatuloy ng gawain ng ibang account. I-enable ang [paglipat](rotation.md) sa chat o grupo masyadong |
| **Mga file ng proyekto** | Ang isang modelo na sumusuporta sa mga tool ay maaaring gumana sa mga file sa loob ng chat's access antas |
| **Magpatakbo ng mga utos** | Ang provider ay maaaring makatanggap ng command output pagkatapos ng indibidwal na pag-apruba. Command ay maaaring mag-access ng mga file nang direkta |

Magsimula sa read-only mode. Hihilingin ang ahente upang ilista ang mga file sa isang sample folder at makilala ang README pamagat. I-compare ang sagot sa editor. Sa pamamagitan ng workspace isulat access ito ay maaaring lumikha ng isang file o palitan ang isang natatanging pasahe sa isang file na ito ay basahin.

Ang mga file na tool ay nangangailangan ng mga kaugnay na mga landas, umiiral na mga direktoryo at UTF-8 mga file hanggang sa 128 KiB. Ang mga nakatagong path at symlinks ay hindi kasama. Command tumatakbo sa proyekto ugat para sa hanggang sa 60 segundo na may limitadong output. Ang isang pag-ikot ay nagbibigay-daan sa hanggang sa 40 modelo ng mga kahilingan at 80 tool tawag. Ang bawat command ay nangangailangan ng pagkumpirma kahit na may buong access.

Pagkatapos HTTP 429 ang serbisyo ay gumagamit ng oras ng muling pagsubok kung ibinigay. Paglipat ng mga skips API profile na kulang sa mga tool ang gawain ay ginagamit na. Ang provider ay maaaring makatanggap ng mga nilalaman ng file, command output at [konteksto ng pag-uusap](rotation.md#ano-ang-susunod-na-agent-na-natatanggap). Ang mga raw na nilalaman ng attachment ay hindi kasama sa API na ito. [API error](troubleshooting.md).
