# Uhusiano na mifano

Kufungua **☰ → Fungua mipangilio → Miunganisho → Ongeza muunganisho**. Kuamua nini mfano wanapaswa kuona.

| Malengo | Uhusiano | Angalia |
| --- | --- | --- |
| Kuelezea kanuni pasted | Mazungumzo ya maandishi | Hutuma mazungumzo bila zana mradi |
| Kupata na kurekebisha bug | Imewekwa wakala au [API wasifu](api.md) na zana | Kazi folder, mfano na ruhusa |
| Kuendelea juu ya mipaka quota | Akaunti mbili au zaidi zinazofaa | Rotation ruhusa na zana sambamba juu ya kila |
| Kazi kupitia ndani ACP mpango | ACP wakala | executable ni kuonekana kwa mhariri na kusainiwa katika |

![Aina nne ya uhusiano katika VS Code](../../product/connections/vscode-add.png)

## Mifano ya mitaa

1. Kuanza Ollama au LM Studio, kushusha mfano na kuruhusu API server.
2. Kufungua **Mfano wa ndani**. upanuzi kuangalia `http://127.0.0.1:11434/v1` kwa Ollama na `http://127.0.0.1:1234/v1` kwa LM Studio.
3. Kwa bandari tofauti, kuchagua **Wengine server ndani** na kuingia msingi URL. Chagua mfano kugunduliwa au kuingia ID yake halisi.
4. Kwa orodha tupu, mtihani ugunduzi kutoka upanuzi mwenyeji. Kwa ajili ya Ollama katika PowerShell, kukimbia amri zifuatazo.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

orodha ya IDs inathibitisha katalogi upatikanaji. Kutuma ujumbe wa chat mfupi kuangalia uamuzi. Badala bandari `1234` kwa LM Studio.

## Editor mifano na huduma ya wingu

- **Tafuta VS Code mifano** inaonyesha mifano mhariri hufanya inapatikana. Angalia mtoa upanuzi na kuingia katika wasifu huo.
- Kwa ajili ya **OpenRouter** au **Kushikamana uso**, kuingia kupitia browser kutoka ndani ya VS Code dirisha. Kama ni lazima, kuingia umma maombi ID chini ya **Hugging Face · Maendeleo**.
- Chini ya **Mtoa huduma za wingu**, kutafuta kwa jina au uwanja. Kwa anwani tofauti, kuanzisha [desturi API](api.md).

## Wajumbe imewekwa

Kwa Codex au Claude Code, kufunga mpango sawa. Chagua **Wakala aliyesakinishwa → Ingia**, kukamilisha kuingia na kuthibitisha hali ya akaunti. Katika VS Code, **Nakili kiungo cha kuingia** karibu Codex kujiandikisha-in inakuwezesha kuchagua browser juu ya mashine hiyo. Kuacha mhariri wazi. Nakala tena anarudi kiungo sawa hadi kukamilika, kufuta au kumalizika. Kuhifadhi kiungo hiki binafsi.

ACP inaunganisha kuzungumza na mpango wakala. Kuingia kupitia mhariri terminal. Google Antigravity matumizi `agy acp --login`, Mistral Vibe matumizi `vibe` na Kimi Code matumizi `kimi login`. [executables kwa kuzungumza](reference.md) inaweza tofauti kutoka login amri. Kuanza upya mhariri baada ya mabadiliko PATH. Mpango wakala kudhibiti zana zake na ruhusa.

## Kusimamia uhusiano

Chat inaonyesha kuwezeshwa uhusiano. Mara nyingi ni nyota angavu sana. Unaweza kuokoa mfano na hoja ngazi tofauti kwa kila wakala kuunga mkono. Kuacha mashamba haya tupu kwa defaults mtoa.

Kupumzika siri uhusiano na anashikilia vyeti vyake na historia. Angalia jina kabla ya kuchagua **… → Kufuta akaunti**. Kwa uhusiano maandishi kuhusishwa unaweza kurudi kwa chat-pekee mode wakati kuhifadhi uhusiano maandishi. Mapitio [mradi upatikanaji](work.md) kabla ya kufanya kazi juu ya faili.
