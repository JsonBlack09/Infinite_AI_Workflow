# Quotas, badyet at mga istatistika

## Tinatayang oras hanggang sa isang pause

Buksan ang **Account & paggamit** upang makita ang natitirang limang oras at lingguhang quota at i-reset ang mga oras kapag kilala. Gamitin ang **Lahat ng mga account** upang ihambing ang mga ito. Ang mga handa na account ay maaaring walang mga pagbabasa pa. Ang paulit-ulit na pag-sign-in sa parehong provider at email ay binibilang nang isang beses.

![Halimbawa ng forecast at natitirang limang oras at lingguhang quota](../../../media/marketplace-account-quota.png)

Ang halimbawa ng mga pagtatantya 1 h 30 min sa account na ito nag-iisa at 14 h 48 min hanggang sa unang pause sa paglipat. Palawakin ang mga hula para sa mga lokal na oras ng resume at ang susunod na stretch ng trabaho. Ang mga pagtatantya ay nagbabago sa paggamit.

Ang pag-ikot ay maaaring cross provider. Ang forecast ay gumagamit ng mga sukat mula sa kasalukuyang provider. **Pagsukat** kailangan hindi bababa sa sampung minuto ng mga aktibong pagsukat at isang quota pagbabago. Payagan ang 15–30 aktibong minuto para sa isang mas kapaki-pakinabang na pagtatantya. Ang pag-asang magkaroon ng form ay hindi bilang aktibong trabaho.

## Magtakda ng isang gawain badyet

Buksan ang badyet gauge malapit sa kahon ng mensahe. Ang target ay sumasaklaw sa gawain at follow-ups. Checks mangyari sa mga hangganan ng tugon, kaya ang isang tugon ay maaaring tapusin sa target. Gamitin ang mga control ng provider upang limitahan ang aktwal na singil.

| Mode | Kapag gamitin ito |
| --- | --- |
| **Walang limitasyon** | Mag-stop nang manu-mano. Ang mga limitasyon ng provider ay nananatiling |
| Token | I-track ang maraming mga turn at mga switch ng account. Model API nangangailangan ng iniulat input at output token counts |
| Lingguhang porsyento | Mag-track ng mga pagbabago sa isang solong account nang hindi nag-swipe |

Ang porsyento ng mga target ay magagamit para sa Codex na may ChatGPT sign-in at isang iniulat na pitong araw na window. Ang limang oras na window ay hindi maaaring pinili.

Simula sa 35% ginagamit, isang karagdagang 5% ay nangangahulugang paunti-unti sa paligid ng 40% ginagamit. Ang iba pang mga chat sa account na iyon ay maaaring ilipat ang parehong pagbabasa. Tingnan ang badyet at pila bago magpatuloy.

## Basahin ang mga istatistika

Buksan ang **☰ → Magbukas ng mga setting → Pangkalahatan**. I-on ang **Ipakita ang mga token sa listahan ng chat** sa ilalim ng tagapili ng wika. Ito ay nalalapat sa bawat chat sa pagitan ng mga workspace sa parehong VS Code profile. Pagkatapos ng isang upgrade, ang unang workspace buksan mo na may isang naka-save na kagustuhan supplies ang unang halaga.

I-right-click ang pangalan ng chat at piliin ang **Estadistika**.

Para sa mga detalye, pumili ng isang chat o **Buong serye ng chat**. Tingnan ang input at output token, agent oras, mga mensahe, tool tawag at binago ang mga file kung saan magagamit. Collapse ang chain para sa kabuuang o palawakin ito upang ihambing ang mga bahagi.

- **—** ay nangangahulugan na walang ulat, **≥** isang bahagyang kabuuang at **≈** tinatayang oras.
- Ang mga ito ay tinatawag na mga token. Ang output ay kinabibilangan ng mga token na pag-iisip. Iwasan ang pagdaragdag subtotals dalawang beses.
- Mas lumang Codex chat ay maaaring mabawi ang isang tumutugma lokal na ulat nang walang isang modelo ng kahilingan. Kung nawala ang profile at mga ulat, hindi maibabalik ng extension ang paggamit mula sa haba ng pag-uusap.

Subukan ang [interactive tatlong-chat halimbawa](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) upang ihambing ang isang bahagi at ang buong gawain.
