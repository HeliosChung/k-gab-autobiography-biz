# 1단계 지시서: SSOT 원고 발췌 · 스토리보드 · 내레이션 대본 작성

## 1. 단일 진실 공급원(SSOT) 경로 및 격리 규칙
모든 사실, 커리큘럼, 용어, 사례는 아래 3종 파일에서만 추출한다.

- **시리즈 01 (수강생용 교재)**: `D:\K-GAB_Autobiography_Biz\05_출판확정본_자동화원본\01_시리즈01_수강생용교재\시리즈01_99_전체합본_FINAL.docx`
- **시리즈 02 (강사용 이론·부록)**: `D:\K-GAB_Autobiography_Biz\05_출판확정본_자동화원본\02_시리즈02_강사용이론부록\시리즈02_99_전체합본_FINAL.docx`
- **시리즈 03 (강사용 10주 교안)**: `D:\K-GAB_Autobiography_Biz\05_출판확정본_자동화원본\03_시리즈03_강사용10주교안\시리즈03_99_전체합본_FINAL.docx`

> **절대 참조 금지**:
> - `D:\K-GAB_Autobiography_Biz\Claude outputs\*` (과거 `_r1`~`_rN` 초안)
> - `D:\K-GAB_Autobiography_Biz\05_출판확정본_자동화원본\05_자격모듈_및_지부확장_대기함\*` (미등록 민간자격·법인·지부 설계안)

---

## 2. `.docx` 본문 안전 발췌 방법 (Python)
필요한 주차·장만 가볍게 추출해 요약한다.

```python
import zipfile, xml.etree.ElementTree as ET
def read_docx_paragraphs(path):
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    return ["".join(t.text or "" for t in p.findall(".//w:t", ns)).strip()
            for p in root.findall(".//w:p", ns) if any(t.text for t in p.findall(".//w:t", ns))]
```

---

## 3. 공개물 표기 · 자막 · TTS 발음 변환 표준

| 항목 | 필수 기준 | 금지 / 주의 |
|---|---|---|
| **브랜드 표기** | `K-GAB` | `K-GAP` 절대 금지 |
| **브랜드 발음 (TTS)** | **`케이지에이비`** | `케이갭` 절대 금지 |
| **창시 학자 표기** | **`제임스 비렌(James E. Birren)`** | `제임스 에이 비렌` 절대 금지 |
| **역할·교재 표기** | `시리즈 01·02·03`, `강사`, `강사 양성과정`, `수료 평가표` | `1권·2권`, `지도사` 금지 |
| **공개 금지 표현** | *(사용 금지)* | `공인`, `자격 심사`, `자격 발급`, `자격증 발급`, `인증원 발행`, `민간자격`, `사단법인`, `지부` |
| **화면 자막 길이** | **띄어쓰기 포함 12자 이내** (시니어 고가독성) | 13자 이상 2줄 넘침 지양 |
| **원고 분량 표준** | 공백 포함 `1,200~1,500자(유연 범위)` | 고정 1,500자 단정 금지 |

### TTS 발음 치환 실전 요령 (`narration_script.md` 섹션 3)
Qwen3-TTS가 한국어 숫자·영문 약어를 자연스럽게 읽도록 `[섹션 3]`에는 **소리 나는 대로** 적는다.
- `K-GAB` → `케이지에이비`
- `AI` → `에이아이`
- `10주` → `십 주` 또는 `열 주` (문맥에 맞게 통일)
- `3:7 황금률` → `삼 대 칠 황금률`
- `30초` → `삼십 초`
- 호흡이 필요한 의문문·강조 구절은 쉼표(`,`)로 자연스러운 휴지를 준다 (예: `"시작해, 볼까요?"`, `"어떤 냄새가, 났어요?"`).

---

## 4. 표준 파일 포맷 (기존 자동화 스크립트 100% 호환)

### 4-1. `storyboard.md` 필수 구조 (`generate_videos.py` · `assemble_video.py` 호환)
- 상단 메타에 화면 비율(`16:9` 또는 `9:16`), 총 길이(초), 트랙(A/B/C)을 명시한다.
- 각 컷은 `## Cut 01` ~ `## Cut NN` 헤딩으로 구분하고 아래 항목을 빠짐없이 적는다.
  - **목표 길이(초)**
  - **화면 자막 (12자 이내)**: `- **자막**: \`...\`` 형식 권장 (`preflight_check.py` 자동 검사)
  - **내레이션 원문**
  - **카메라 · 동작 · 배경음/효과음**
  - **시각 생성 프롬프트** (트랙 A: 영문 이미지·영상 프롬프트 / 트랙 B: HTML 레이아웃·단계 스펙 / 트랙 C: `PROCESS_CONFIG` 단계 정의)

### 4-2. `narration_script.md` 필수 구조 (`generate_voice.py` 자동 파싱 호환)
`generate_voice.py`가 바로 파싱할 수 있도록 반드시 **`## [섹션 3]`** 하위에 **`### 3-2.`** 코드 블록을 두고 `[CUT 01]` ~ `[CUT NN]` 태그를 사용한다.

```markdown
## [섹션 3] AI 음성 합성(TTS) 전용 발음 치환 대본

### 3-2. 컷별 복사 전용 블록
```text
[CUT 01]
누구에게나, 말하지 못한 이야기 한 권이 있습니다.

[CUT 02]
케이지에이비 에이아이 자서전 수업, 함께 시작해, 볼까요?
```
```

---

## 5. 승인 게이트 ① 진입 전 자동 사전 검수 (`preflight_check.py`)
스토리보드와 대본 초안이 완성되면 사용자에게 보여 주기 전에 반드시 아래 명령을 실행해 **BLOCKER 0건**을 확인한다.

```powershell
python "d:\K-GAB_Autobiography_Biz\.agents\skills\kgab-video-studio\scripts\preflight_check.py" "<프로젝트폴더>"
```

검사 통과 후 **컷별 자막(글자 수 포함)·내레이션·예상 총 길이 요약표**를 제시하고 **⏸ 승인 ①**을 받는다.
