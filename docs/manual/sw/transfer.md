# Kuuza nje, kuagiza na faragha

## Chagua faili haki

| Malengo | Hatua | Kutoka nje |
| --- | --- | --- |
| Geuza akaunti na mapendeleo | Nje na kuagiza `.octoai` au JSON | Mazungumzo, alama, nywila na API vifungo |
| Kuhifadhi mazungumzo readable | Nje ya mazungumzo kwa Markdown au JSON | Maudhui ya kiungo na zana logi |
| Kuhifadhi kuingia-katika kabla ya kusasisha | Kufanya tofauti ulinzi backup na mtihani kurejesha | Hata password-kulinda mipangilio ya nje ya nchi kuacha kuingia katika data |

## Mapendekezo

1. Katika eneo la kazi ya kuaminika, kufungua **☰ → Fungua mipangilio → Kuagiza**. Vidhibiti kuonekana katika header, kama mishale katika paneli mdogo.
2. Chagua akaunti, mtoa na defaults mfano, moja kwa moja resume na yoyote Autopilot wasifu unataka. Tazama alama na maelekezo kwa maelezo ya kibinafsi.
3. Chagua password-kulinda `.octoai` faili. Kuhifadhi nenosiri tofauti. Soma JSON ni sahihi tu wakati wewe kudhibiti upatikanaji wa maudhui.
4. On marudio kuchagua **Kuagiza** na marekebisho ya nyongeza na mabadiliko. Akaunti zilizopo kuweka amri yao na mipangilio. Maelezo mapya Autopilot kuonekana kushindwa katika workspace hii.
5. Kufungua **Miunganisho → Ingia** kwa kila akaunti mpya. Re-ingia itifaki, mwisho, mfano na muhimu katika Model API mazingira. Rejea ruhusa na kukimbia [mtihani mfupi](start.md) wakati ufungaji wa awali bado inapatikana.

## Kuhamisha akaunti vikundi

Chagua kila mwanachama wa kila kundi. Kama A anatumia B, basi B pia ni pamoja na wote. Makundi ya sehemu na tupu ni kuacha. Kuuza nje mipangilio mfano pekee hutoa nje makundi. Kuagiza skips makundi kwamba mgogoro kwa jina, ID au uanachama na kundi kuokolewa. Kuthibitisha hatua katika kikomo na reassign makundi kwa folders kuzungumza.

## Kuhifadhi mazungumzo

Chagua **⋯ → Kuagiza mazungumzo…** juu ya mstari kuzungumza. Chagua sehemu moja au mnyororo wote. faili ni pamoja na maombi, majibu, timestamps na majina ya kuunganishwa. Chat JSON haiwezi kuingizwa kama mipangilio. Ondoa data binafsi na kanuni kabla ya kushiriki faili.

## Ambapo data anaishi

Huduma ya maghala [muhtasari wa ujumbe wa awali](rotation.md) na ID ya ujumbe wa mwisho inajumuisha katika database chat. Mipangilio ya kuuza nje kuacha wote wawili.

Maandishi uhusiano ni mali ya wasifu wako VS Code. Funguo na maelezo yao ya kuingia kupitia kivinjari huhifadhiwa katika SecretStorage. Maandishi na ACP historia kutegemea eneo la kazi. Huduma inahifadhi mazungumzo, foleni na takwimu katika SQLite mitaa. Kuingia-katika inaweza kutegemea mfumo wa kuhifadhi taarifa na tofauti CLI wasifu. Katika kumbukumbu rasimu inaweza kutoweka wakati maoni kufungwa.

Ili kuhifadhi kuingia wakati wa kuboresha, tofauti back up orodha ya akaunti, sera ya uhusiano na vifaa uthibitishaji sahihi kwa kila njia ya kuingia. Kulinda backup, kuacha mazungumzo na mtihani kurejesha nje ya wasifu kazi. Kuhifadhi ufungaji wa awali haijaharibiwa kama uthibitisho kushindwa. Mikutano ya kufutwa inaweza kuhitaji kuingia mpya.
