---
name: process-3d-simulator
description: 제조·작업·업무 공정의 단계 텍스트, SOP, 기획안 또는 영상 대본을 입력받아 외부 3D 모델(GLB) 없이 즉시 브라우저에서 실행되는 인터랙티브 3D 공정 시뮬레이터(단일 HTML 또는 React+Three.js)를 생성하는 스킬. 기본 도형 기반 설비·컨베이어 조립, 원료→가공품→완제품 상태 머신, 설비 상단 3D 공간 라벨(CCP/품질 검사 진행률 0~100%·기준 충족 배지), 카메라 lerp 추적 및 시점 프리셋(전체/설비/공정), 상단 스테퍼·배속(0.5x~4x)·배치 완료 요약 모달·누적 생산량 HUD, 자막+Web Speech API(ko-KR)/사전 녹음 음성 동기화, MP4 영상 자동 캡처(renderAt)까지 일괄 구현한다. "3D 공정 시뮬레이터", "스마트팩토리 3D 시각화", "제조 공정 웹 시뮬레이션", "작업 공정 3D 애니메이션", "HACCP/CCP 공정 시뮬레이터", "process-3d-simulator" 요청에 사용.
metadata:
  version: "2.0.0"
  source_repo: "keerhee/kma-auto-genai-3-1"
  compatible_runtimes: ["Antigravity", "Claude Code", "Cursor"]
---

# process-3d-simulator — 3D 공정 시뮬레이터 자동 생성 스킬

어떤 도메인(식품 제조·HACCP, 스마트공방, 조립 라인, 물류·포장, 콘텐츠 제작 파이프라인 등)의 **공정 단계 텍스트·기획안·영상 대본**이 들어오면, `PROCESS_CONFIG` JSON 스펙을 구조화한 뒤 **외부 `.glb` 없이 즉시 실행되는 인터랙티브 3D 웹 시뮬레이터**를 생성한다.

```
① 입력 분석          ② 스펙 확정            ③ 3D 시뮬레이터 생성           ④ 자가 검수(5항목)       ⑤ 선택: MP4 영상화
텍스트/SOP/기획안 → PROCESS_CONFIG JSON → base_template.html 복제·주입 → 구문·렌더·싱크 점검 → renderAt(t)+FFmpeg
                                          (또는 React+Three.js 변환)
```

---

## 설계 철학 — "바닥은 단단하게, 확장은 유연하게"

### 반드시 지키는 바닥 (품질 하한선)
1. **무(無)GLB 즉시 실행 기본**: 외부 3D 파일이나 빌드 도구 없이 단일 HTML 파일을 더블클릭(또는 로컬 서버)하는 즉시 브라우저에서 60fps로 동작해야 한다. *(단, `modelUrl` 필드를 통해 추후 `.glb` 모델을 얹을 수 있는 슬롯을 유지한다.)*
2. **원문 사실 존중 · 수치 날조 금지**: 입력 문서에 없는 CCP 기준치·온도·시간·생산량 수치는 지어내지 않는다. 시연용 예시 수치를 채울 때는 반드시 라벨이나 설명에 `(예시)` 또는 `[가정]`을 명시한다.
3. **데이터 ↔ 엔진 완전 분리**: 모든 공정명, 설비 타입, 원료→완제품 형태 변화, 품질 기준(CCP), 카메라 좌표, 자막·내레이션은 상단 `PROCESS_CONFIG` 단일 객체에 집중시킨다.
4. **이중 구동(Interactive + Deterministic)**: 실시간 사용자 조작(`requestAnimationFrame`)과 프레임 단위 영상 녹화(`window.renderAt(t)`)를 동시에 지원한다.
5. **접근성 및 음성 안전성**: 한국어 자막 바 + 하이브리드 음성(`audioUrl` 우선, 미지정 시 `Web Speech API ko-KR` 자동 폴백) + 자막 크기 조절 + 키보드 단축키를 기본 탑재한다.

---

## 참조 파일 안내 (필요한 단계에서만 읽기)

| 파일 | 역할 | 읽는 시점 |
|---|---|---|
| `reference_3d_blueprint.md` | 6대 핵심 3D 아키텍처 코드 패턴, 5대 진화 업그레이드, `PROCESS_CONFIG` 전체 JSON 스키마, 설비/제품 레시피 카탈로그 | **2단계(설계) · 3단계(구현)** |
| `base_template.html` | 즉시 브라우저 실행 가능한 표준 단일 HTML 골격 (`Three.js r180` ES Module, 스튜디오 조명, 동적 3D CCP 배지, 하이브리드 음성, `renderAt(t)` 내장) | **3단계(구현 시 복사·커스터마이즈)** |

---

## 실행 워크플로우 (5단계)

### 0단계: 입력 수집 및 산출물 형식 판정
1. 사용자가 제공한 재료(공정 단계 목록, SOP 문서, 영상 대본, 기획안, 또는 구두 설명)를 읽는다.
2. 출력 형식을 판정한다:
   - 별도 지정이 없으면 **단일 HTML(`base_template.html` 기반)**을 기본값으로 선택한다.
   - 사용자가 `React`, `Vite`, `Next.js`, `Three.js 컴포넌트`를 명시한 경우에만 React + `@react-three/fiber` 또는 `useEffect + Three.js` 래퍼 구조로 생성한다.
3. 핵심 공정 단계가 2개 미만이거나 목적 도메인이 모호하면, 1~2개의 짧은 질문으로 핵심 단계(4~8개 권장)와 CCP/품질 포인트를 확인한다.

### 1단계: `PROCESS_CONFIG` JSON 스펙 설계
`reference_3d_blueprint.md`의 스키마에 맞춰 `PROCESS_CONFIG`를 구성한다. 각 단계(`steps[]`)에는 아래 6가지 축을 빠짐없이 정의한다.

| 축 | 필수 필드 | 설계 기준 |
|---|---|---|
| **식별·설명** | `id`, `short`, `name`, `en`, `desc` | 상단 스테퍼용 짧은 이름(`short`, 2~5자) + 상세 설명 |
| **설비·공간** | `equipType`, `equipName`, `color`, `duration` | `conveyor`, `mixer`, `oven`, `robot`, `packager`, `scanner`, `custom` 중 선택 (기본 도형 조합) |
| **원료→완제품 변신** | `productStage` (`shape`, `color`, `scale`, `parts`) | 단계가 지날수록 원료 → 반가공품 → 포장/완제품으로 외형·색상·부품이 점진 변화 |
| **품질·CCP 배지** | `ccpLabel`, `ccpTarget`, `qaRule`, `passBadge` | 설비 상단 3D 라벨에 표시할 검사명, 기준치, 진행률 0→100% 도달 시 `'기준 충족'` 배지 점등 |
| **카메라** | `camOffset`, `targetOffset` | 설비별 최적 앵글 (`전체` / `설비` / `공정` 3종 시점 프리셋 자동 계산) |
| **자막·내레이션** | `narration`, `subtitles[]`, `audioUrl`(선택) | 한 문장 35자 이내 자연스러운 구어체, 한글 발음 주의어(영문 약어·단위)는 읽기 좋게 표기 |

> **승인 게이트 (복잡한 실무 공정일 때)**: 단계가 6개 이상이거나 실제 HACCP/품질 기준치가 걸린 현장 프로젝트라면, 코드 생성 전에 `PROCESS_CONFIG` 요약표를 먼저 보여 주고 사용자 확인을 받는다.

### 2단계: 3D 시뮬레이터 코드 생성
1. `base_template.html`을 대상 작업 폴더(예: `output/<slug>_3d_sim.html`)로 복사한다.
2. `PROCESS_CONFIG` 블록을 도메인 데이터로 교체한다.
3. 도메인 특화 설비나 제품 형태가 필요한 경우, `createStationEquipment(step, index)`와 `updateProductAppearance(stepIndex, localT)` 함수만 최소 침습으로 확장한다.
   - **조명·재질 표준**: `ACESFilmicToneMapping` + `PCFSoftShadowMap` + `RoomEnvironment`(PMREM) 유지
   - **동적 3D 라벨 최적화**: `CanvasTexture` 재드로잉은 진행률 정수 퍼센트(`Math.floor(pct)`) 또는 상태(`대기`/`진행중`/`기준 충족`)가 바뀔 때만 `tex.needsUpdate = true` 실행 (Dirty-Flag 캐시)
   - **선택적 GLB 확장**: `step.modelUrl` 또는 `config.productModelUrl`이 지정되면 `GLTFLoader`로 로드 후 `Box3` 정규화 자동 적용, 미지정·로드 실패 시 프로시저럴 도형으로 안전 폴백

### 3단계: 5대 자가 검수(Self-QA) 실행
사용자에게 결과를 전달하기 전에 반드시 아래 5항목을 검증한다.

1. **구문·런타임 무결성**: `<script type="module">` JS 구문 오류 0건, CDN importmap(`three@0.180.0`) 경로 정상, 브라우저 콘솔 에러 0건.
2. **상태 머신·배치 순환 검증**: 1단계 → 마지막 단계 진행 시 원료→가공품→완제품 형태 전환, 마지막 단계 완료 시 누적 생산량 `+1` 및 **배치 완료 요약 모달** 정상 출력, `[다음 배치 시작]` / `[리셋]` 정상 초기화.
3. **3D 라벨·HUD 동기화**: 설비 상단 3D 라벨의 진행률(0~100%) → `'기준 충족'` 배지 전환, 상단 스테퍼 진행 바, 좌측 정보 카드, 실시간 자막 바가 모두 동일 `stepIndex`와 일치.
4. **카메라·컨트롤·접근성**: `전체` / `설비` / `공정` 시점 프리셋 전환 부드러움(`1 - Math.exp(-dt * k)`), 배속(`0.5x`, `1x`, `2x`, `4x`), 자막 글씨 확대(보통/크게/아주 크게), 키보드 단축키(`Space`, `←/→`, `1/2/3`) 작동.
5. **음성·영상 호환성**: `audioUrl` 부재 시 Web Speech API(`ko-KR` 최적 음성 스코어링 + 문장 분할 + 10초 `resume` keepAlive + 발화 중 라인 자동 감속) 정상 동작, `window.renderAt(t)` 호출 시 지정 시각 프레임 결정론적 렌더 가능.

### 4단계: (선택) MP4 홍보·교육 영상 자동 추출
사용자가 "이 3D 시뮬레이터를 영상(MP4)으로 뽑아줘"라고 요청하면, `reference_3d_blueprint.md` §7의 Playwright + FFmpeg 캡처 레시피를 적용해 `window.__CAPTURE = true` 모드로 `window.renderAt(t)` 프레임을 캡처하고 `-16 LUFS` 오디오(복제 음성/BGM)와 합성한다.

---

## 범위 경계 (Scope Boundary)
- **포함**: 텍스트/SOP/기획안 → 3D 인터랙티브 공정 시뮬레이터 HTML/React 생성, 3D 공정 상태 시각화, 실시간 자막·음성 내레이션, 결정론적 프레임 캡처 지원.
- **제외**: 실제 PLC/MES 제어 명령 송신, 고정밀 CAD(STEP/IGES) 치수 시뮬레이션, 무단 크롤링, 입력에 없는 규제·인증 사실의 임의 확정.
