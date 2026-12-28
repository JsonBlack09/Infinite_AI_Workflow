# Rotational na kazi ya kuendelea

Wakati akaunti inafikia kikomo chake, upanuzi moja kwa moja huchagua akaunti ijayo inapatikana kutoka kwa mtoa huo au mwingine na kuendelea kazi hiyo katika tab sawa. Hii inahitaji mzunguko kuwa na uwezo na marudio halali.

## Kuwezesha moja kwa moja kubadilisha

1. Kufungua **Mipangilio → Miunganisho**. Ingia katika angalau akaunti mbili zinazofaa. Kwa API wasifu kuruhusu **Kubadilisha kiotomatiki** na kutoa zana zinazohitajika kwa ajili ya kazi.
2. Kufungua **Mipangilio → Vikundi** na [kuongeza akaunti kwa kundi](groups.md). Chini ya **Kuzunguka**, kuchagua mkakati na kuamua nini hutokea katika kikomo. Kuokoa kundi.
3. Katika akaunti picker, bonyeza jina la kundi kwa kutumia wanachama wake kwanza. Matumizi ya icon karibu na jina la kubadilisha mkakati. **Imezimwa** inazuia kubadili.
4. Angalia [bajeti](usage.md). Kikomo cha tokeni kinaruhusu kubadilisha akaunti. asilimia ya kila wiki bajeti pins kazi kwa akaunti moja.

## Kulinganisha mikakati

Akaunti ya kwanza haina kiasi kilichobaki. pili ina 40% kila wiki kiasi kushoto na tatu ina 75%. Wote wawili ni wapumbavu na kusaidia kazi.

| Mkakati | Akaunti ijayo |
| --- | --- |
| **Katika orodha mpangilio** | Akaunti ya pili. Uchaguzi wraps mwisho wa orodha |
| **Wengi kila wiki quota kushoto** | Kwanza ni akaunti ya tatu. Hii ni default kwa mazungumzo mpya. Ties kufuata orodha ya utaratibu |

Mahesabu bila kusoma kila wiki ranging nyuma ya wale kupima. Bila kusoma, orodha amri inatumika. Follow-ups na mabadiliko ya mkakati kuweka akaunti ya sasa. Chagua **Otomatiki** tena kuchagua afresh. Na kubadilishwa haiwezekani, **Otomatiki** huanza na akaunti ya kwanza inapatikana na kukaa huko.

## Wakati jibu la mwisho kutumika hadi quota

Kutuma kufuatilia katika mazungumzo sawa. Akaunti ya haki inachukua. Vinginevyo **Kusubiri kwa ajili ya quota** inaonekana pamoja na ujumbe kusubiri. Usipeleke mara mbili. Kwa kuanzisha tena moja kwa moja, huduma inasubiri kwa ajili ya kwanza inayojulikana reset. Kwa muda hakuna reset, default kujaribu tena muda ni dakika kumi. Katika VS Code kuangalia `octoaiInfinite.autoResumeOnLimitReset`.

Kupanua **Katika kikomo** kwa ajili ya nyakati reset. Kama kiasi inapatikana, kuangalia [zana ya upatikanaji](api.md) na [akaunti busy](queue.md). Mtoaji quotas na ada bado kutumika.

## Nini wakala wa pili anapata

Kama kazi kamwe kuanza, ombi kamili inaweza kujaribu tena. Wakati kuendelea kazi wewe mamlaka, wakala ni aliuliza kuangalia matokeo ya hatua kuingiliwa kabla ya kujaribu tena. folda kazi na kuhifadhiwa marekebisho kukaa katika nafasi. Queued kazi anasubiri kwa ajili ya kazi ya sasa.

akaunti ijayo inaweza kupokea ujumbe wako wa hivi karibuni, majibu, maamuzi, faili njia, kanuni na kuangalia matokeo. Huduma hii inazuia logi terminal na fomu ya mashamba ya rangi siri.

**Kabla ya kuwezesha kuzunguka**, kuhakikisha kila mtoa uwezo wa kupata taarifa hiyo. Mpokeaji anaweza kupata mazungumzo yote, ikiwa ni pamoja na kanuni na data pasted katika ujumbe wa kawaida. Kuangalia mazingira mwenyewe kabla ya kutuma, matumizi [Gumzo jipya lenye muktadha](history.md).

## Jinsi mazungumzo kumbukumbu kazi

Mabadiliko ya akaunti kudumisha majadiliano kabla ya kutuma kazi yoyote. Kwa mfano, msaidizi inapendekeza mbinu mbili kukusanya. Unaweza kujibu "ya pili" na kuuliza kwa nini. Wote chaguzi, jibu lako na swali kusafiri pamoja. Msaidizi ni kuulizwa kujibu swali hili. Kutenda juu ya pendekezo inahitaji makubaliano yako.

- **Mabadiliko ya hivi karibuni.** upanuzi kusoma ujumbe umma katika orodha pamoja na tawi kuchaguliwa, ikiwa ni pamoja na majibu msaidizi na majibu ya umma kwa fomu. Mkutano mfupi anasafiri katika kamili. Kupunguza muda wa kupumzika kunaweza kutokea katika nafasi yake ya awali kabla ya maombi ya baadaye kuendelea.
- **Historia** Baada ya jibu katika mazungumzo ya muda mrefu uhusiano huo unaweza kuelezea kwa kifupi chaguo mbadala, sababu, maamuzi na marekebisho. Hii tofauti background ombi hutumia tokens. Upanuzi anahifadhi muhtasari na ujumbe wake mwisho kujumuishwa ndani ya nchi. update ijayo hutumia kwamba muhtasari na kubadilishana baadaye.
- **Kazi ya hali.** Wakati zana mbio, wito wa hivi karibuni ni pamoja na majina yao na kama walifanikiwa, kushindwa au kuwa na matokeo yasiyojulikana. File mabadiliko na hatua isiyokamilika kuonekana tofauti. majadiliano bila vitendo ina sehemu hakuna kazi.

**Nini hutokea katika swichi**

Swali ni swali. Kifupi "kufanya hivyo" inafuata pendekezo kwamba inahusu. Maswali ya umma fomu kuweka chaguzi zao kwa ajili ya. upanuzi anasubiri kwa ajili ya kujibu fomu wazi. Ikiwa mzigo unapofika kwenye kituo cha kupokea, unapokea ujumbe wa kupokea, basi ujumbe huo unaitwa ujumbe wa kutuma. Kazi ya kusimamishwa inaendelea kusimamishwa. Matumizi ya kuacha kifungo kwa kuaminika kuacha kazi. Mfano wa kutafsiri maelekezo ya fomu huru.

Kama kikomo kuingilia kazi, wakala ijayo anapata habari kuhusu shughuli za awali. Angalia matokeo usiofaa kabla ya kurudia uendeshaji. Ujumbe wa kihistoria na muhtasari pekee hazikubaliwi kufanya maamuzi.

**Ni kiasi gani inafaa**

Huduma makadirio maandishi ukubwa na inaruhusu hadi 60% ya mpokeaji wa mazingira dirisha kwa historia na ombi. Hii huacha nafasi kwa maelekezo, zana na jibu. Unaweza kutaja dirisha kwa ajili ya [desturi API](api.md). Sijulikana windows default kwa makadirio ya 8,192 tokens kwa ajili ya API na mifumo ya mitaa au 32,768 kwa uhusiano mwingine. Kubadilisha mfano baada ya kufungua rasimu inaweza kufupisha maandishi ya zamani tena. Ombi la mwisho katika mazungumzo bado kamili.

Katika kikomo ghafla huduma hutumia muhtasari kuokolewa na kama wengi baadaye kubadilishana kama fit. Bila muhtasari ni fadhila ya kubadilishana hivi karibuni. Ujumbe mrefu sana unaweza kufupishwa hadi mwisho wake. Angalia maelezo muhimu katika [mpya kuzungumza rasimu](history.md). Kufungua si wito mfano.

huduma inahitaji muhtasari kati ya majibu katika mkutano wa mwenyeji wa ndani. Kwa bajeti ya alama, inaangalia malipo yaliyobaki na kumbukumbu ya matumizi yaliyoripotiwa na mtoa huduma. Kila wiki asilimia mipaka, fedha caps na runtimes kutengwa kuzima ombi hili background. Huduma hii haibadilishi akaunti ili kutengeneza muhtasari.
