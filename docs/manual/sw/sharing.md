# Makundi mawili na 6 na 10 akaunti

Makundi mawili yanaweza kusaidiana bila hatua ya ruhusa ya ziada. Na **Mipangilio ya juu** mbali, kushiriki tayari inaruhusiwa.

## Kuanzisha upatikanaji wa pamoja

Kufungua kila kundi chini ya **Mipangilio → Vikundi**. Angalia mipangilio hii juu ya tab **Kuzunguka** na kuokoa kila kundi.

| Kuanzisha | A | B |
| --- | --- | --- |
| Wajumbe | A1…A6 | B1…B10 |
| Automatic-kubadilisha | Wengi kila wiki quota kushoto | Wengi kila wiki quota kushoto |
| Wakati kundi kufikia mipaka yake | Matumizi yoyote akaunti inapatikana | Matumizi yoyote akaunti inapatikana |
| Mipangilio ya juu | Imezuiwa | Imezuiwa |

Chagua **A** katika mazungumzo. Kudhania wanachama wote ni alijiandikisha katika, kusaidia zana mahitaji kazi na ni akaunti tu inapatikana. Kuacha asilimia ya kila wiki bajeti mbali.

1. Wakati A ina mwanachama halali na asilimia, A hutumia akaunti yake mwenyewe. Zaidi ya hisa katika B peke yake si kusababisha kubadili.
2. Wakati akaunti sita wote kufikia mipaka yao, B inatoa mwanachama. Kati ya akaunti sawa busy na kusoma, B huchagua asilimia ya juu ya kila wiki quota kushoto.
3. Hata kama wajumbe kumi wote ni busy, mwanachama mzuri wa B na quota inaweza kuanza kazi nyingine katika sambamba, chini ya uwezo wa huduma.
4. Kama A ya kiasi resets katikati ya kazi, kazi mbio anabaki na B. ombi ijayo inaweza kurudi kwa A. Hii inatumika katika njia zote mbili.

**Kazi mfano.** Kwa mzigo sawa na hakuna kusoma kila wiki, server mtihani kurudi HTTP 429 kwa kila mwanachama wa kundi la awali. A1 → … → A6 → B1 · B1 → … → B10 → A1. Halisi ili inatofautiana na upatikanaji, mzigo na kusoma hisa.

## Badilisha mwelekeo mmoja

Hatua katika mipaka ya kudhibiti ambapo kazi ya kundi hili inaweza kwenda. Kushirikiana kudhibiti kama makundi mengine yanaweza kutumia wanachama wa kundi hili.

| Mabadiliko kutoka Setup awali | A → B? | B → A? |
| --- | --- | --- |
| Kuhifadhi mipangilio ya awali | Ndiyo | Ndiyo |
| Kuanzisha B kwa **kusubiri kwa reset** | Ndiyo | Hapana |
| Kuwezesha mipangilio ya juu katika B na kuharibu kushiriki huko | Hapana | Ndiyo |
| Kuweka wote kwa **kusubiri kwa reset** | Hapana | Hapana |

Hii meza inadhania mkakati mtendaji katika makundi yote mawili. Kuchagua **Imezimwa** chini ya **Automatic-kubadilisha** katika B kuacha B kutoka kutoa mgombea na kutoka switching moja kwa moja kwa A.

## Kikomo ukubwa

- **Tu A na B.** chaguo pana inaweza kujumuisha baadaye kundi la tatu au akaunti ungrouped. Kuanzisha **Kutumia kundi jingine** katika kila na kuchagua nyingine kwa jina.
- **Kazi ya kundi hili tu.** Chagua **kusubiri kwa reset** na kuzima kushiriki katika mipangilio ya juu. Kupangia kundi hili maalum kwa kuzungumza. **Otomatiki** ina wigo mpana.
- **Kushiriki, kazi moja kwa wakati.** Katika kundi la kumiliki, kuruhusu kazi nyingi na wazi nested sambamba chaguo. Clear wote kama wewe pia wanataka kuepuka kuwapa kusubiri kazi kwa akaunti fulani.

## Kama mazungumzo ni kusubiri

Angalia [uteuzi wa akaunti](groups.md) na [Kuonyesha](queue.md). akaunti busy, login kushindwa na kukosa ruhusa zana ni masuala tofauti. Ikiwa viwango vyote vinavyoruhusiwa vimetumika, angalia [moja kwa moja resume](rotation.md). muhtasari wa kazi yako inaweza kufikia mtoa mwingine.
