# Koneksyon at modelo

Buksan ang **☰ → Magbukas ng mga setting → Mga koneksyon → Magdagdag ng koneksyon**. Magpasya kung ano ang modelo ay dapat makita.

| Layunin | Koneksyon | Tingnan |
| --- | --- | --- |
| Ipaliwanag ang naka-paste code | Tekstong chat | Nagpapadala ng pag-uusap nang walang mga tool sa proyekto |
| Hanapin at ayusin ang isang bug | Naka-install na ahente o [API profile](api.md) na may mga tool | Nagtatrabaho folder, modelo at mga pahintulot |
| Magpatuloy sa paglipas ng quota limits | Dalawang o higit pang mga kwalipikadong account | Paglipat ng pahintulot at mga sumusuporta sa mga tool sa bawat |
| Magtrabaho sa pamamagitan ng isang lokal na ACP programa | ACP agent | Ang executable ay nakikita sa editor at naka-sign sa |

![Apat na uri ng koneksyon sa VS Code](../../product/connections/vscode-add.png)

## Lokal na modelo

1. Simulan ang Ollama o LM Studio, mag-load ng isang modelo at paganahin ang API server.
2. Buksan ang **Lokal na modelo**. Ang extension na ito ay sinusuri ang `http://127.0.0.1:11434/v1` para sa Ollama at `http://127.0.0.1:1234/v1` para sa LM Studio.
3. Para sa isang iba't ibang port, pumili **Iba pang mga lokal na server** at ipasok ang base URL. Pumili ng isang natuklasan modelo o ipasok ang eksaktong ID nito.
4. Para sa isang walang laman na listahan, pagsubok pagkatuklas mula sa extension host. Para sa Ollama sa PowerShell, patakbuhin ang mga sumusunod na utos.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Ang isang listahan ng mga IDs nakumpirma katalogo access. Ipadala ang isang maikling chat message upang suriin ang pagpapalagay. Palitan port `1234` para sa LM Studio.

## Editor ng mga modelo at mga serbisyo sa cloud

- **Hanapin ang VS Code modelo** ay nagpapakita ng mga modelo ng editor na ginagawang magagamit. Tingnan ang extension ng provider at mag-sign in sa parehong profile.
- Para sa **OpenRoute** o **Hugging mukha**, mag-sign in sa pamamagitan ng browser mula sa isang lokal na VS Code window. Kung kinakailangan, ipasok ang pampublikong application ID sa ilalim ng **Hugging Face**.
- Sa ilalim ng **Cloud provider**, hanapin ang pangalan o domain. Para sa iba pang address, i-set up ang isang [pasadyang API](api.md).

## Naka-install na mga ahente

Para sa Codex o Claude Code, i-install ang mga katumbas na programa. Piliin ang **Naka-install na ahente → Mag-sign in**, kumpletuhin ang login at kumpirmahin ang katayuan ng account. Sa VS Code, **Kopyahin ang link sa pag-sign in** sa tabi ng Codex sign-in ay nagbibigay-daan sa iyo upang pumili ng isang browser sa parehong machine. Mag-iwan ang editor bukas. Pagkopya muli ay bumalik ang parehong link hanggang sa pagkumpleto, pagkansela o pagkumpleto. Panatilihin ang link na ito pribado.

ACP konektado chat sa isang agent program. Mag-sign in sa pamamagitan ng editor terminal. Google Antigravity ginagamit `agy acp --login`, Mistral Vibe ginagamit `vibe` at Kimi Code ginagamit `kimi login`. Ang [executables para sa chat](reference.md) ay maaaring naiiba mula sa login command. I-restart ang editor pagkatapos PATH pagbabago. Ang agent program ay kumokontrol ng mga tool at mga pahintulot nito.

## Pamahalaan ang mga koneksyon

Ang Chat ay nagpapakita ng mga naka-enable na koneksyon. Ang mga ito ay mga regular na modelo. Maaari mong i-save ang modelo at pag-iisip antas hiwalay para sa bawat suportadong agent. Mag-iwan ang mga patlang na ito walang laman para sa default provider.

Ang pag-pause ay nagtatago ng koneksyon at pinapanatili ang mga kredensyal at kasaysayan nito. Tingnan ang pangalan bago pumili **… → I-delete ang account**. Para sa isang naka-link na koneksyon sa teksto maaari kang bumalik sa chat-only mode habang pinapanatili ang koneksyon sa teksto. Repasuhin [project access](work.md) bago nagtatrabaho sa mga file.
