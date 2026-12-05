---
name: kgab-video-studio
description: K-GAB 자서전 쓰기 출판 확정본 3부작(_FINAL.docx SSOT)과 G:\내 드라이브\00_EBC_자동화_워크스페이스\K-GAB 영상 파이프라인을 결합하여 홍보·강의·쇼츠·3D 공정 설명 영상을 8단계로 자동 제작하는 통합 영상 스튜디오 스킬. 목적과 비용에 따라 트랙 A(캐릭터 3D 시네마틱 · Veo/Omni + Qwen3-TTS), 트랙 B(영상 API 비용 0원 · HTML 개념·도식 모션 + 복제 음성), 트랙 C(3D 공정 시뮬레이터 · renderAt 캡처) 중 최적 트랙을 선택하고, 3회 승인 게이트(기획·비주얼·최종 시사)와 자동 사전 검수(preflight_check.py)·피드백뷰어 수정 루프를 제공한다. "K-GAB 영상 만들어줘", "자서전 쇼츠 제작", "시리즈 01 영상화", "강사양성과정 홍보영상", "자서전 강의 설명 영상", "kgab-video-studio", "[피드백]" 수정 요청에 사용.
metadata:
  version: "1.0.0"
  ssot_root: "G:\\내 드라이브\\00_EBC_자동화_워크스페이스\\k-gab-autobiography-biz\\05_출판확정본_자동화원본"
  video_workspace: "G:\\내 드라이브\\00_EBC_자동화_워크스페이스\\K-GAB 영상"
  companion_3d_skill: "G:\\내 드라이브\\00_EBC_자동화_워크스페이스\\k-gab-autobiography-biz\\_extracted_3d_process_skill"
---

# kgab-video-studio — K-GAB 자서전 영상제작 자동화 스킬

> **원칙**: 규칙은 `project_vision.md`와 `video_rules.md`에, 반복 절차는 이 스킬에, 실행과 검증은 스크립트에 둔다. **사람은 주제 선택과 3번의 승인 게이트 판단만 맡고, 발췌·검수·생성·합성·재조립은 에이전트가 끝낸다.**

---

## 1. 절대 불변 바닥 규칙 (모든 트랙 공통)
1. **단일 진실 공급원(SSOT) 엄수**: 원고·개념·대본·자막·설명란은 오직 아래 `_FINAL.docx` 3종에서만 발췌한다.
   - `05_출판확정본_자동화원본/01_시리즈01_수강생용교재/시리즈01_99_전체합본_FINAL.docx`
   - `05_출판확정본_자동화원본/02_시리즈02_강사용이론부록/시리즈02_99_전체합본_FINAL.docx`
   - `05_출판확정본_자동화원본/03_시리즈03_강사용10주교안/시리즈03_99_전체합본_FINAL.docx`
   - **절대 참조 금지**: `Claude outputs/` 과거 초안(`_r1`~`_rN`) 및 `05_출판확정본_자동화원본/05_자격모듈_및_지부확장_대기함/` 문서.
2. **공개 표기·용어·발음 통일**:
   - 표기 통일: `K-GAB` · `시리즈 01·02·03` · `강사` · `강사 양성과정` · `수료 평가표` · `지능형 필사 비서` · `제임스 비렌(James E. Birren)`
   - 음성·TTS 발음 통일: `K-GAB` → 반드시 **`케이 지에이비`** (`케이-지에이비`, `케이지에이비`·`케이갭` 금지)
   - 공개 금지어(0건 유지): `K-GAP`, `제임스 에이 비렌`, `자격증 발급`, `자격 발급`, `자격 심사`, `공인`, `인증원 발행`, `민간자격`, `사단법인`, `지부`, `지도사`
3. **자막 가독성 (시니어 친화)**: 화면 자막은 **띄어쓰기 포함 12자 이내**, 하단 안전 여백(15%) 준수, 고대비 굵은 글씨 + 반투명 검정 배경 박스(`BorderStyle=3`).
4. **기존 원본 무수정 격리**: `G:\내 드라이브\00_EBC_자동화_워크스페이스\K-GAB 영상`의 기존 완성본(`05_완성/K-GAB_1분영상.mp4`)과 기준 자산(`00_기준사진`, `01_캐릭터`, `00_오디오보관함`)은 절대 덮어쓰지 않는다. 새 프로젝트는 독립 폴더(`G:\내 드라이브\00_EBC_자동화_워크스페이스\K-GAB 영상\projects\<YYYYMMDD_주제슬러그>\`)에 생성하고, 수정본은 `_v2`, `_v3` 버전을 부여한다.

---

## 2. 3가지 영상 제작 트랙 자동 분기

| 트랙 | 제작 엔진 | 영상 API 비용 | 권장 용도 | 상세 지시서 |
|---|---|---|---|---|
| **트랙 A: 캐릭터 시네마틱** | `character_sheet.png` → AI 장면 이미지 → `generate_videos.py`(Veo/Omni) → Qwen3-TTS → `assemble_video.py` | 유료(API) | 대표 홍보 영상(30~60초), 감성 브랜딩 쇼츠 | `references/stage2_track_a_cinematic.md` |
| **트랙 B: 개념·도식 모션** | `_FINAL.docx` → HTML 1920×1080 / 1080×1920 단계별 모션·흐름도(`seek(t)`) → Playwright 캡처 → Qwen3-TTS → FFmpeg | **0원** | 10주 주차별 요약 강의, `3:7 황금률`·`빨간 펜 3단어 수술`·`3불 원칙` 설명 영상, B2G 제안 영상 | `references/stage2_track_bc_motion_3d.md` |
| **트랙 C: 3D 공정 시뮬레이터** | `_extracted_3d_process_skill/base_template.html` + `PROCESS_CONFIG` → `window.renderAt(t)` 캡처 + Qwen3-TTS | **0원** | K-GAB 10주 자서전 완성 프로세스 3D 시각화 (웹 체험 + MP4 겸용) | `references/stage2_track_bc_motion_3d.md` |

---

## 3. 8단계 실행 파이프라인 & 3회 승인 게이트

> **단계별 문서 읽기 규칙**: 한 단계를 시작할 때 해당 단계의 `references/` 문서만 읽는다. 진행 상태는 프로젝트 폴더의 `status.md`에 기록해 세션이 끊겨도 즉시 이어 간다.
>
> **승인 게이트 선택 화면 규칙 (필수)**: 승인 게이트 ①·②·③ 및 주요 분기점에서는 일반 텍스트 질문 대신 **객관식 선택 화면(`ask_question`)**을 띄운다. 선택지는 3~4개로 간결하게 구성하되, **1번 최상단은 반드시 `(Recommended)` 추천 다음 액션**, **2번은 현재 단계 부분 수정**, **3번은 방향 전환·재기획**, *(필요 시 4번은 미리보기·추가 확인)* 순으로 배치한다.

| 단계 | 수행 내용 | 참조 문서 / 실행 도구 | 게이트 |
|---|---|---|---|
| **0. 프로젝트 착수** | 주제·출처(`시리즈 01~03`)·비율(`16:9`/`9:16`)·길이·트랙(A/B/C) 확정 → `projects/<slug>/` 및 `status.md` 생성 | `templates/status_template.md` | — |
| **1. SSOT 발췌 & 대본** | `_FINAL.docx` 발췌 → `storyboard.md` + `narration_script.md`(섹션 3 TTS 치환 포함) 작성 → `preflight_check.py` 실행(오류 0건) | `references/stage1_ssot_and_script.md`, `scripts/preflight_check.py` | **⏸ 승인 ①** *(기획·자막·대본 확정)* |
| **2. 시각 초안 & 검수 보드** | 트랙 A: 장면 이미지(`02_장면/`) + `storyboard_board.html` / 트랙 B·C: HTML 씬 + `contact_sheet.png` 사전 캡처 | `references/stage2_track_a_cinematic.md` 또는 `stage2_track_bc_motion_3d.md` | **⏸ 승인 ②** *(구도·닮음·겹침 육안 확인)* |
| **3. 영상/프레임 생성** | 트랙 A: `generate_videos.py --cuts ...` / 트랙 B·C: Playwright `renderAt(t)` 30fps 프레임 캡처 | `G:\내 드라이브\00_EBC_자동화_워크스페이스\K-GAB 영상\scripts\generate_videos.py` | `ffprobe` 전 컷 확인 |
| **4. 강사 복제 음성 합성** | `.venv_tts` Qwen3-TTS(`generate_voice.py --cuts ...`)로 컷별 `.wav` 생성, 끝음·발음 확인 | `references/stage3_audio_qa_feedback.md`, `generate_voice.py` | 길이·음절 확인 |
| **5. 오디오 믹싱 & 최종 조립** | `00_오디오보관함` BGM·SFX 선곡 → `assemble_video.py` 기반 FFmpeg 조립(`-an`, `sidechaincompress` 덕킹, `.ass` 자막, 공식 엔딩 카드) | `references/stage3_audio_qa_feedback.md`, `assemble_video.py` | `-16~-20 LUFS` |
| **6. 5대 자동 QA & 피드백 뷰어** | `qa_report.json` + 대표 프레임 5장 점검 + 프로젝트 폴더에 `feedback_viewer.html` 복사·안내 | `templates/feedback_viewer.html` | **⏸ 승인 ③** *(최종 시사 & 원클릭 수정)* |
| **7. 메타데이터 패키징 & 기록** | `upload_metadata.md` 자동 생성(`preflight_check.py` 재통과) + `작업기록.md`·`WORK_LOG.md` 최상단 기록 | `references/stage3_audio_qa_feedback.md` | — |

---

## 4. `[피드백]` 원클릭 수정 루프 (굽기 후 수정 요청 시)
사용자가 `feedback_viewer.html`에서 **`[📋 피드백 목록 복사]`**로 `[피드백]` 블록을 붙여 넣으면 처음부터 다시 만들지 않고 아래 순서로 **해당 컷만 외과적으로 수정**한다.
1. 붙여 넣은 타임코드(`MM:SS.s`)와 컷 번호를 대조해 수정 대상(자막 / 음성 / 영상 / BGM / 타이밍)을 분류하고 **«수정 계획 표»**를 한 번 확인받는다.
2. 자막·타이밍·BGM 수정 → `assemble_video.py`만 재실행(10초 내외).
3. 특정 컷 발음 수정 → `narration_script.md` 해당 컷만 보정 후 `generate_voice.py --cuts N` → 재조립.
4. 특정 컷 화면 수정 → 해당 컷 이미지/프레임만 재생성(`_v2` 백업) → 재조립.

---

## 5. 시작 절차
1. 요청에 `[피드백]`이 포함되어 있으면 즉시 **§4 수정 루프**로 진입한다.
2. 새 영상 제작 요청이면 **주제 · 출처(`시리즈 01/02/03`) · 화면 비율(`16:9` 가로 / `9:16` 세로 쇼츠) · 희망 트랙(A/B/C)** 중 누락된 항목만 한 번에 짧게 확인한다.
3. 확인이 끝나면 `references/stage1_ssot_and_script.md`를 읽고 0~1단계를 시작한다.
