# Custom API na ruhusa

Kufungua **Mipangilio → Miunganisho → Ongeza muunganisho → Kibinafsi API**. Kwa huduma inayojulikana, matumizi **Mtoa huduma za wingu** na kuangalia [orodha](catalog.md). Kuthibitisha mfanyabiashara na uwanja kabla ya kuingia muhimu. Mtoa huduma anaweza kulipa kwa maombi.

## Futa katika uhusiano

1. Chagua label kutambuliwa. Kuanzisha API format kwa mechi server.
2. Enter msingi URL na toleo yake prefix. upanuzi huongeza njia ya uendeshaji. meza inatumia mfano wa uwanja.
3. Enter mfano ID au kuchagua **Kupakia mtoa mifano**. Kuweka muhimu katika API muhimu shamba. Kuhifadhi vitambulisho na vigezo swali nje ya URL. Remote seva zinahitaji HTTPS. Localhost inaweza kutumia HTTP bila muhimu.
4. Kuokoa uhusiano na kutuma ujumbe mfupi bila data binafsi. ombi la kwanza inaangalia mfano upatikanaji. Kama mfano ugunduzi kushindwa, jaribu sahihi mfano ID manually.

Kuwezesha mzunguko au wakala ruhusa inatoa **Ukubwa wa muktadha kwa tokeni (si lazima)**. Matumizi ya dirisha kamili kumbukumbu na mtoa mfano, kutoka 1,024 kwa 10,000,000 tokens. Kuacha wazi kama sijulikani. Hii kuweka husaidia huduma [historia ya mazungumzo](rotation.md).

| Ukubwa | Msingi | Njia ya matokeo |
| --- | --- | --- |
| OpenAI Mazungumzo ya kukamilika | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Majibu | `https://example.com/v1` | `/v1/responses` |
| Ujumbe wa Anthropic | `https://example.com/v1` | `/v1/messages` |

## Kutoa tu ufikiaji unahitaji

Mawasiliano mapya kuanza kama mazungumzo maandishi. Tathmini **… → Ruhusa** juu ya uhusiano. Maelezo ya zamani inaweza kudumisha misaada ya awali.

![demo wasifu inaruhusu kuzunguka na faili mradi na amri kushindwa](../../product/connections/vscode-permissions.png)

| ruhusa | Nini mabadiliko |
| --- | --- |
| **Kubadilisha kiotomatiki** | Hii profile inaweza kuendelea kazi ya akaunti nyingine. Kuwezesha [kubadili](rotation.md) katika mazungumzo au kundi pia |
| **Faili ya mradi** | mfano kwamba inaunga mkono zana inaweza kufanya kazi na faili ndani ya kiwango cha upatikanaji wa chat |
| **Tekeleza amri** | mtoa anaweza kupokea amri pato baada ya idhini ya mtu binafsi. Amri inaweza kufikia faili moja kwa moja |

Kuanza katika kusoma tu mode. Kuuliza wakala kwa orodha ya files katika folder sampuli na kutambua kichwa README. Kulinganisha jibu na mhariri. Kwa workspace kuandika upatikanaji inaweza kujenga faili au badala ya kifungu kipekee katika faili ni kusoma.

File zana zinahitaji njia kuhusiana, directories zilizopo na UTF-8 files hadi 128 KiB. Njia siri na symlinks ni nje. Amri kukimbia katika mradi mzizi kwa hadi 60 sekunde na pato mdogo. mzunguko inaruhusu hadi 40 maombi mfano na 80 zana wito. Kila amri inahitaji kuthibitisha hata na upatikanaji kamili.

Baada ya HTTP 429 huduma hutumia muda kujaribu tena kama kutolewa. Kubadilisha skips API wasifu kwamba kukosa zana kazi tayari kutumika. mtoa anaweza kupokea maudhui ya faili, amri ya pato na [mazungumzo mazingira](rotation.md#nini-wakala-wa-pili-anapata). Raw attachment maudhui ni nje ya hii API kupewa. [API makosa](troubleshooting.md).
