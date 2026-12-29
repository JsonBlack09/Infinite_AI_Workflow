# 설치 및 첫 번째 채팅

## VS Code

1. VS Code 1.99 또는 그 이후의 버전에서, **확장자** 를 열고 **Darklight** 로 [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) 를 찾습니다. `Darklight.octoai-infinite` 를 검색하고 **설치** 를 선택합니다.
2. 수동 설치를 위해서는 Windows, Linux 또는 macOS와 일치하는 x64 또는 ARM64 아키텍처를 위해 [출시](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) 에서 **VSIX** 을 다운로드하십시오. **확장자 → … → VSIX에서 설치...** 를 선택하고 해당 파일을 선택합니다.
3. 알고 있는 신뢰할 수 있는 폴더를 엽니다. 액티비티 바에서 문어 아이콘을 선택하거나 명령 팔레트에서 **Infinite AI Workflow: 채팅 열기** 를 실행합니다.
4. 인터페이스는 영어로 시작됩니다. 메시지 입력란 옆의 지구상을 사용하거나 **☰ → Open Settings → General → Interface language** 을 사용합니다. 편집기와 일치하도록 **Follow VS Code** 을 선택합니다. 명령 팔레트는 항상 편집기 언어를 따릅니다.

## JetBrains

IDE 버전 2026.1 이상에서는 **Settings → Plugins → Marketplace** 를 열고 [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) 를 찾아서 **Install** 를 선택합니다. 2024.3에서 수동 설치를 위해, 플랫폼에 대한 JetBrains 플러그인 ZIP을 다운로드합니다. **Settings → Plugins → ⚙ → Install Plugin from Disk…** 에서 손상되지 않은 아카이브를 선택합니다.

메시지가 나타나면 다시 시작합니다. 신뢰할 수 있는 로컬 프로젝트를 열고 **View → Tool Windows → Infinite AI Workflow → New chat** 을 선택합니다. 설정 및 라이선스 관리를 위해 도구 창 작업을 사용합니다.

## 보내기 전에

사용을 확인하십시오. VS Code에서 **Infinite AI Workflow: License** (`octoaiInfinite.license`) 를 실행합니다. 선택은 로컬로 저장됩니다. 개인은 상업적 클라이언트 작업을 포함하여 프로젝트를 무료로 사용할 수 있습니다. 조직은 자신을 대신하여 작업하려면 유료 라이선스가 필요합니다. [프로젝트 용어](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) 또는 [라이선스 요청](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml) 를 참조하십시오.

1. **☰ → 설정 열기 → 연결 → 연결 추가** 와 [모델 또는 에이전트 선택](connections.md) 를 엽니다.
2. **새 채팅** 또는 **저장하고 채팅 시작** 를 선택합니다. 첫 번째 에이전트 실행을 위해 **읽기 전용** 를 선택하고 폴더를 확인합니다.
3. “주문 보고서에 두 개의 필드를 제안하십시오.”라고 물어보세요. 답변 후 “CSV 헤더에 그 필드를 사용하십시오.”라는 질문을 하십시오. 같은 이름이 반환되는지 확인하십시오. 이 테스트는 개인 데이터 또는 파일 액세스가 필요하지 않습니다.
4. 목록에서 대화를 다시 엽니다. 두 개의 메시지, 연결 이름 및 모델을 확인합니다. 답변이 없으면 [문제 해결](troubleshooting.md) 을 참조하십시오.

![예제 작업, 채팅 기록 및 검토를위한 변경 사항 VS Code](../../../media/marketplace-workbench.png)

## 업그레이드

활성 작업을 먼저 완료합니다. 0.7.x에서 업그레이드할 때는 이전 확장을 비활성화하고 데이터를 유지하고 모든 VS Code 창을 다시 시작합니다. 이전 설치를 제거하기 전에 기록 및 계정을 확인하십시오. [설정 내보내기](transfer.md) 은 로그인 데이터를 제외합니다.
