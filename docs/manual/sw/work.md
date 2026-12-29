# Kazi na faili mradi

## Kuchagua folder na mfano

Matumizi folder kudhibiti karibu na kifungo cha mazungumzo mpya. Kuanza katika directory tupu, subfolder au Git checkout. upanuzi anashikilia subfolder wewe kuchagua na anaacha ujenzi repository kwa wewe. Chagua folda moja kwa ajili ya mazungumzo mpya. Baada ya kazi huanza, kubadili folders inafungua tab tofauti na anaacha kazi ya awali na rasimu haijaharibiwa.

Chagua mfano inapatikana na kiwango cha hoja kama kuunga mkono. Uchaguzi wa mtoa huduma unaweza kuwa tofauti. Recheck hoja baada ya kubadilisha mifano. Katika kuzungumza mkono, `/status` inaonyesha kukimbia Configuration.

## Chagua ufikiaji

| Mtindo | Inafaa kwa ajili ya |
| --- | --- |
| **Kusoma tu** | Kuchunguza kanuni na mipango mabadiliko |
| **Eneo la kazi** | Mradi wa marekebisho na maombi ya ruhusa kwa ajili ya tathmini |
| **Ufikiaji kamili** | Kuaminika kazi kwamba zinahitaji amri au faili nje ya mradi. kawaida maombi inaweza kuepukwa |

Katika ndani Codex au Claude Code kuzungumza, kutumia udhibiti wa upatikanaji karibu na kisanduku cha ujumbe au kuingia `/permissions read-only`, `/permissions write` au `/permissions full-access`. Kubadilisha upatikanaji wakati wa mbio kuvuruga hatua ya sasa na resumes kazi na ruhusa mpya. Matendo ya awali bado yapo. Kuendelea inaweza kutumia quota.

API wasifu kuwa [ruhusa ya ziada](api.md). Pamoja na ACP mpango imewekwa udhibiti wa upatikanaji. Autopilot shughulikia tu maombi ambayo kweli kufikia mazungumzo.

## Mfano fix na matokeo verifiable

1. Matumizi `git status --short` katika mtihani checkout kurekodi mabadiliko yanayosubiri. Kuanza na **Kusoma tu**.
2. Kuuliza “Kupata CSV kuuza nje kazi. Kuelezea nini hutokea kwa koma ndani ya jina la bidhaa na kupendekeza mtihani wa chini. “Kuthibitisha njia na kazi katika mradi.
3. Tathmini mpango na kubadili **Eneo la kazi**. Kuuliza kwa ajili ya mtihani wa kurudi nyuma na `Coffee, whole bean`, uzalishaji na fix. Kuangalia upya amri alipendekeza mtihani tofauti.
4. Matumizi `/diff` au mhariri wa Git kuona. Angalia kwamba parsing ya CSV huzalisha uwanja mmoja wenye koma na kwamba vipimo zilizopo kupita. Kulinganisha files kubadilishana na hatua ya kwanza.

Matumizi ya [chat queue](queue.md) kwa ajili ya marekebisho kutegemea katika checkout moja. Chagua folders tofauti kazi kwa ajili ya kazi huru. Kuokoa mabadiliko yoyote worktree unahitaji kabla ya kufuta kazi ya zamani.
