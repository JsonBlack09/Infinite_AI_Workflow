# Pag-install at unang chat

## VS Code

1. Sa VS Code 1.99 o mamaya, buksan ang **Mga extension** at hanapin ang [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) sa pamamagitan ng **Darklight**. Maghanap para sa `Darklight.octoai-infinite` at pumili ng **Mag-install**.
2. Para sa manual na pag-install, i-download ang **VSIX** mula sa [Paglabas](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) para sa Windows, Linux o macOS at ang tumutugma x64 o ARM64 architecture. Pumili ng **Mga extension → … → I-install mula sa VSIX...** at piliin ang file na iyon.
3. Buksan ang isang pinagkakatiwalaang folder na alam mo. Piliin ang octopus icon sa Activity Bar o patakbuhin ang **Infinite AI Workflow: Buksan ang Chat** sa Command Palette.
4. Ang interface ay nagsisimula sa Ingles. Gamitin ang globo sa tabi ng kompositor o **☰ → Magbukas ng mga setting → Pangkalahatan → Wika ng interface**. Pumili ng **Gamitin ang wika ng VS Code** upang tumugma sa editor. Ang Command Palette palaging sumusunod sa editor ng wika.

## JetBrains

Sa isang IDE bersyon 2026.1 o mamaya, buksan ang **Mga setting → Plugin → Marketplace**, hanapin ang [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) at pumili ng **Mag-install**. Para sa manu-manong pag-install mula sa 2024.3, i-download ang JetBrains plugin ZIP para sa iyong platform. Piliin ang hindi nasira archive sa **Mga setting → Plugin → ⚙ → I-install ang Plugin mula sa Disk...**.

I-restart kung hiniling. Buksan ang isang pinagkakatiwalaang lokal na proyekto at pumili **Mag-navigate → Kagamitan Windows → Infinite AI Workflow → Bagong chat**. Gamitin ang mga tool window aksyon para sa mga setting at lisensya pamamahala.

## Bago ka magpadala

Kumpirmahin ang iyong paggamit. Sa VS Code tumakbo **Infinite AI Workflow: Lisensya**. Ang pagpipilian ay naka-imbak sa lokal. Ang mga indibidwal ay maaaring gamitin ang proyekto para sa libreng, kabilang ang komersyal na trabaho ng kliyente. Kailangan ng mga organisasyon ng bayad na lisensya para sa trabaho sa kanilang ngalan. Tingnan ang [mga tuntunin ng proyekto](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) o [humingi ng isang lisensya](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Buksan ang **☰ → Magbukas ng mga setting → Mga koneksyon → Magdagdag ng koneksyon** at [pumili ng isang modelo o agent](connections.md).
2. Pumili ng **Bagong chat** o **I-save at simulan ang chat**. Para sa iyong unang agent run piliin ang **Basahin lang** at suriin ang folder.
3. Magtanong “Suggest dalawang patlang para sa isang order ulat.” Pagkatapos ng sagot magtanong “Gumamit ng mga patlang na iyon sa isang CSV header.” Tingnan na ang parehong mga pangalan bumalik. Ang pagsubok na ito ay hindi nangangailangan ng pribadong data o file access.
4. I-reopen ang pag-uusap mula sa listahan. Tingnan ang dalawang mensahe, pangalan ng koneksyon at modelo. Kung ang sagot ay nawawala, tingnan ang [Pag-troubleshoot](troubleshooting.md).

![Halimbawa ng gawain, kasaysayan ng chat at mga pagbabago para sa pagsusuri sa VS Code](../../../media/marketplace-workbench.png)

## Pag-upgrade

Magtapos aktibong trabaho una. Kapag upgrading mula sa 0.7.x, huwag paganahin ang lumang extension, panatilihin ang data nito at muling simulan ang lahat ng VS Code windows. I-verify ang kasaysayan at mga account bago alisin ang lumang pag-install. Hindi kasama ng [Mga setting ng pag-export](transfer.md) ang data ng pag-sign in.
