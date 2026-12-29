# स्थापना आणि पहिले संभाषण

## VS Code

1. VS Code 1.99 किंवा त्यानंतरच्या आवृत्तीत **Extensions** उघडा. `Darklight.octoai-infinite` शोधा. [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) चा प्रकाशक **Darklight** आहे याची खात्री करून **Install** निवडा.
2. स्वतः स्थापित करण्यासाठी [प्रकाशित आवृत्त्यांमधून](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) Windows, Linux किंवा macOS आणि x64 किंवा ARM64 यांना जुळणारी **VSIX** फाइल घ्या. **Extensions → … → Install from VSIX…** मधून ती निवडा.
3. विश्वासू फोल्डर उघडा आणि ऑक्टोपसचे चिन्ह दाबा. आदेश पॅलेटमधून **Infinite AI Workflow: चॅट उघडा** हाही पर्याय आहे.
4. सुरुवातीची भाषा इंग्रजी असते. संदेश लिहिण्याच्या जागेजवळील ग्लोब दाबा किंवा **☰ → Open Settings → General → Interface language** उघडा. मराठी निवडा. **Follow VS Code** निवडल्यास संपादकाची भाषा वापरली जाते. आदेश पॅलेट नेहमी संपादकाच्या भाषेत असते.

## JetBrains

IDE 2026.1 किंवा त्यानंतरच्या आवृत्तीत **Settings → Plugins → Marketplace** उघडा. [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) शोधून **Install** निवडा. 2024.3 पासून स्वतः स्थापित करण्यासाठी तुमच्या प्रणालीसाठीचा JetBrains ZIP घ्या. तो न उघडता **Settings → Plugins → ⚙ → Install Plugin from Disk…** मधून निवडा.

सूचना मिळाल्यास IDE पुन्हा सुरू करा. विश्वासू स्थानिक प्रकल्पात **View → Tool Windows → Infinite AI Workflow → New chat** निवडा. याच खिडकीत सेटिंग्ज आणि परवान्याची बटणे आहेत.

## पहिला संदेश

VS Code मध्ये **Infinite AI Workflow: License** (`octoaiInfinite.license`) चालवा. तुमची निवड स्थानिक पातळीवर साठवली जाते. व्यक्तींना व्यावसायिक कामासह वापर मोफत आहे. संस्थेच्या वतीने काम करण्यासाठी संस्थेला सशुल्क परवाना हवा. [अटी वाचा](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) किंवा [परवाना मागवा](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. **☰ → संयोजना उघडा → जोडण्या → जोडणी जोडा** उघडा आणि [मॉडेल किंवा एजंट निवडा](connections.md).
2. **नवीन चॅट** निवडा. एजंटच्या पहिल्या चाचणीसाठी फोल्डर तपासा आणि **फक्त वाचन** निवडा.
3. “ऑर्डरच्या अहवालासाठी दोन स्तंभ सुचव” असे विचारा. उत्तर आल्यावर “हेच स्तंभ CSV च्या पहिल्या ओळीत लिही” असे सांगा. दोन्ही नावे जुळतात का ते पहा. यासाठी खाजगी माहिती किंवा फाइलची गरज नाही.
4. यादीतून चॅट पुन्हा उघडा. संदेश, जोडणी आणि मॉडेल तपासा. उत्तर दिसत नसल्यास [निदान](troubleshooting.md) पहा.

![VS Code मधील काम, इतिहास आणि बदल](../../../media/marketplace-workbench.png)

## अद्ययावत करणे

आधी चालू काम पूर्ण करा. 0.7.x वरून येताना जुना विस्तार बंद करा, त्याचा डेटा ठेवा आणि सर्व खिडक्या पुन्हा सुरू करा. जुनी स्थापना काढण्यापूर्वी खाती आणि इतिहास तपासा. [निर्यात केलेल्या सेटिंग्जमध्ये](transfer.md) लॉगिनची माहिती नसते.
