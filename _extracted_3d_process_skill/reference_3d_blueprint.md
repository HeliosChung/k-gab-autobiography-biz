# 3D 공정 시뮬레이터 기술 레퍼런스 (`reference_3d_blueprint.md`)

> **원본 출처**: `keerhee/kma-auto-genai-3-1` 저장소의 3D 시뮬레이션(`HTML/ev_factory.html`, `HTML/humanoid_factory.html`, `HTML/ev_parts.html`, `보충교재/Day6_최종프로젝트/11_EV조립_모션그래픽_Blender실습/4_소스/공정흐름_3D/index.html` 및 `capture.py`)과 모션·스킬 패키지(`motion-studio`, `concept-explainer-video`, `flow-diagram-video`)를 통합·고도화한 기술 청사진이다.

---

## 1. 표준 데이터 스키마 (`PROCESS_CONFIG`)

엔진 코드를 건드리지 않고 아래 JSON 구조만 교체하면 새로운 도메인의 3D 시뮬레이터가 즉시 구동된다.

```json
{
  "title": "스마트 공방 표준 제조 공정 3D 시뮬레이터",
  "subtitle": "원료 계량 → 배합·성형 → 가열 살균(CCP-1) → 냉각·포장 → 금속검출(CCP-2) · 출하",
  "badgeText": "3D PROCESS TWIN · INTERACTIVE",
  "unitName": "배치",
  "stationSpacing": 16,
  "defaultSpeed": 1,
  "speedOptions": [0.5, 1, 2, 4],
  "theme": {
    "bgTop": "#f3f7fa",
    "bgBottom": "#e4edf3",
    "accent": "#00a8ca",
    "passGreen": "#00b47f"
  },
  "steps": [
    {
      "id": "weighing",
      "short": "계량",
      "name": "원료 입고 · 정밀 계량",
      "en": "RAW WEIGHING",
      "desc": "원재료를 투입 호퍼에서 배합비 오차 ±0.5% 이내로 자동 계량합니다.",
      "equipType": "hopper",
      "equipName": "자동 계량 호퍼 / 로드셀",
      "task": "원료 선별 및 정량 계량",
      "qaRule": "배합비 ±0.5% 이내",
      "digital": "로드셀 중량 실시간 로깅",
      "ccpLabel": "입고 중량 검사",
      "ccpTarget": "10.0kg ±0.05",
      "passBadge": "기준 충족",
      "accentColor": "#2a8cff",
      "duration": 6.0,
      "productStage": {
        "stageType": "raw",
        "color": "#d8c3a5",
        "scale": [1.0, 0.55, 1.0],
        "roughness": 0.85,
        "metalness": 0.05
      },
      "camOffset": [9, 7.5, 13],
      "targetOffset": [0, 1.8, 0],
      "narration": "첫 번째 단계는 원료 입고와 정밀 계량입니다. 로드셀 센서가 배합비 오차 영점 오 퍼센트 이내로 원재료를 정확히 계량합니다.",
      "audioUrl": ""
    }
  ]
}
```

### 필드 규칙
- `equipType` 표준 프리셋: `hopper`(투입·계량), `mixer`(배합·가공), `oven`(열처리·살균·건조), `robot`(로봇 조립·체결), `packager`(포장·실링), `scanner`(비전·금속검출·최종검사)
- `productStage.stageType`: `raw`(원료 덩어리/입자) → `shaped`(성형/가공체) → `heated`(열처리/색상 변화) → `packaged`(포장 케이스) → `certified`(출하 라벨 부착 완제품)
- `audioUrl` *(선택)*: 로컬 또는 웹 `.wav`/`.mp3`(예: Qwen3-TTS 복제 음성) 경로. 빈 문자열이면 `Web Speech API(ko-KR)`로 자동 폴백한다.
- `modelUrl` *(선택)*: 추후 외부 `.glb` 3D 에셋을 연결할 때 사용하는 선택 슬롯.

---

## 2. 핵심 아키텍처 6대 코드 패턴 + 5대 진화 업그레이드

### 패턴 1. 무(無)GLB 기본 도형 조립 규칙 & 스튜디오 조명 (`RoomEnvironment`)
외부 3D 파일 없이 `BoxGeometry`, `CylinderGeometry`, `SphereGeometry`, `ExtrudeGeometry(roundedBox)`, `TubeGeometry(CatmullRomCurve3)`와 반투명 재질(`transparent: true, opacity: 0.18~0.42, depthWrite: false`)로 공장 구역·컨베이어·설비·제품을 조립한다.

```js
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 스튜디오급 PBR 반사광 + ACES 톤매핑 (무텍스처 도형 품질 극대화)
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

// 기본 도형 팩토리
function mat(color, metalness = 0.3, roughness = 0.48, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}
function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function cyl(r, len, m, x = 0, y = 0, z = 0, rz = Math.PI / 2) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 24), m);
  mesh.rotation.z = rz;
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
```

- **계층형 설비 애니메이션 규칙**: 움직이는 부품(로봇 팔 `s`/`e`/`tool`, 교반기 임펠러, 검사 스캐너 링, 승강 리프트)은 반드시 `THREE.Group` 피벗에 넣고 `group.userData`에 참조를 바인딩한다.
- **선택적 GLB 플러그인 패턴 (`공정흐름_3D` 참조)**: `modelUrl`이 주어지면 `GLTFLoader`로 로드한 뒤 `Box3().setFromObject(root)`로 크기와 바닥 높이(`-box.min.y`)를 자동 정규화한다.

---

### 패턴 2. 공정 상태 머신(State Machine) & 제품 변신 + 결정론적 `renderAt(t)`
실시간 시뮬레이션과 MP4 영상 프레임 캡처를 모두 만족하기 위해 **시간 `t` 기반 결정론적 타임라인**을 채택한다.

```js
// 각 단계를 [이동(move) → 작업/검사(work)] 구간으로 펼친 타임라인 생성
function buildTimeline(steps) {
  const phases = [];
  let cursor = 0;
  steps.forEach((st, idx) => {
    const moveDur = idx === 0 ? 1.4 : 2.0;
    phases.push({ type: idx === 0 ? 'enter' : 'move', step: idx, t0: cursor, dur: moveDur });
    cursor += moveDur;
    const workDur = st.duration || 5.5;
    phases.push({ type: 'work', step: idx, t0: cursor, dur: workDur });
    cursor += workDur;
  });
  phases.push({ type: 'exit', step: steps.length - 1, t0: cursor, dur: 1.8 });
  cursor += 1.8;
  return { phases, totalDuration: cursor };
}

// Smoothstep 보간으로 원료 → 가공품 → 완제품 전환
const ease = u => u * u * (3 - 2 * u);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
```

- **형태 변신 규칙**:
  - `raw` (원료 입자/덩어리) → `shaped` (정형 블록/실린더, `scale.lerp`) → `heated` (열처리·도장 색상 `material.color.lerp`) → `packaged` (반투명/불투명 외포장 케이스 하강 장착) → `certified` (상단 녹색 인증 씰 점등 + 스캐너 링 왕복)
- **결정론적 훅**: `window.renderAt(simTime)`을 호출하면 어떤 시각 `t`에서도 컨베이어 위치, 제품 외형, 설비 동작, 3D 라벨 진행률, 카메라 좌표, HUD가 100% 동일하게 재현된다.

---

### 패턴 3. 설비 상단 3D 공간 라벨 (CCP/품질 검사 0~100% + '기준 충족' 배지)
`CanvasTexture` + `THREE.Sprite`를 결합하되, GPU 부하를 막기 위해 **Dirty-Flag 캐시**로 상태나 정수 퍼센트가 변할 때만 캔버스를 다시 그린다.

```js
function createStationBadgeSprite(step, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 190;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(5.4, 1.85, 1);

  let lastKey = '';
  function update(pct, status) {
    const p = Math.round(clamp(pct, 0, 100));
    const key = `${p}|${status}`;
    if (key === lastKey) return; // Dirty-Flag: 변화 없으면 재드로잉 생략
    lastKey = key;

    ctx.clearRect(0, 0, 560, 190);
    // 배경 카드, 공정명, CCP 기준치, 0~100% 진행 바, status==='pass'일 때 녹색 '기준 충족' 배지 렌더링
    // ...
    tex.needsUpdate = true;
  }
  update(0, 'idle');
  return { sprite, update };
}
```

- 상태 3단계: `idle`(대기) → `active`(검사 중 0~99%, 파랑/시안 프로그레스 바) → `pass`(100% 완료, 녹색 `'✓ 기준 충족'` 배지 영구 점등).

---

### 패턴 4. 프레임 독립 카메라 `lerp` 추적 & 3종 시점 프리셋
`OrbitControls` 위에 목표 좌표 `camGoal`을 두고 프레임 레이트에 무관한 지수 감쇠 보간을 적용한다.

```js
const camGoal = { pos: new THREE.Vector3(), target: new THREE.Vector3() };

// 시점 프리셋 3종: 'overview'(전체) | 'station'(설비 클로즈업) | 'follow'(공정 추적)
function computeCameraGoal(mode, stepIdx, productX) {
  const st = PROCESS_CONFIG.steps[stepIdx];
  const sx = stationX[stepIdx];
  if (mode === 'overview') {
    const midX = (stationX[0] + stationX[stationX.length - 1]) / 2;
    return { pos: [midX, 24, 38], target: [midX, 1.5, 0] };
  }
  if (mode === 'station') {
    return {
      pos: [sx + st.camOffset[0] * 0.72, st.camOffset[1] * 0.78, st.camOffset[2] * 0.72],
      target: [sx + st.targetOffset[0], st.targetOffset[1], st.targetOffset[2]]
    };
  }
  // 'follow' (공정 제품 추적)
  return {
    pos: [productX + st.camOffset[0], st.camOffset[1], st.camOffset[2]],
    target: [productX, st.targetOffset[1], 0]
  };
}

// 애니메이션 루프 내 부드러운 이동 (사용자 수동 드래그 시 일시 양보 가능)
const alphaPos = 1 - Math.exp(-dt * 2.8);
const alphaTgt = 1 - Math.exp(-dt * 3.2);
camera.position.lerp(camGoal.pos, alphaPos);
controls.target.lerp(camGoal.target, alphaTgt);
```

---

### 패턴 5. 상단 스테퍼 · 배속(0.5x~4x) · 배치 완료 모달 · 누적 생산량 HUD
- **상단 헤더 + 스테퍼(`.stepper`)**: 각 공정 카드에 번호 배지, 짧은 공정명, 하단 실시간 진행 바(`.step-bar`), 완료 체크 표시(`done`) 배치. 클릭 시 해당 단계로 즉시 점프.
- **우상단 누적 생산량 카운터**: `누적 생산량 N 배치` + 현재 배치 상태 램프(대기/가동/완료).
- **하단 컨트롤 독**:
  - 재생/일시정지/리셋
  - 배속 선택(`0.5x`, `1x`, `2x`, `4x`)
  - 시점 프리셋 3버튼(`전체` / `설비` / `공정`)
  - 자막 크기 순환 버튼(`가+`: 보통 → 크게 → 아주 크게)
  - 음성 제어(현재 공정 다시 듣기, 자동 음성 ON/OFF, 한국어 음성 선택, 발화 속도 슬라이더)
- **배치 완료 요약 모달**: 마지막 단계 종료 시 자동 표시 — `완료 배치 번호`, `총 공정 수`, `CCP 기준 충족률(100%)`, `누적 생산량` 요약 + `[다음 배치 연속 생산]` / `[모달 닫기]` 버튼.

---

### 패턴 6. 자막 + 하이브리드 음성 내레이션 (`audioUrl` + `Web Speech API ko-KR`)
1. **자막 동기화**: `splitSentences(narration)`으로 문장 배열을 만들고, 현재 재생 중인 문장 인덱스를 하단 고대비 자막 바(`#subtitleBar`)에 즉시 출력한다.
2. **하이브리드 엔진**:
   - `step.audioUrl`이 있으면 `<audio>` 엘리먼트로 재생(예: Qwen3-TTS 복제 음성) + 문장 길이 비율에 맞춰 자막 자동 순환.
   - `step.audioUrl`이 비어 있으면 `Web Speech API(ko-KR)` 실행:
     - `voiceScore()`로 한국어 고품질 음성(`Yuna`, `SunHi`, `Heami`, `Google 한국어`, `Natural/Neural`) 자동 최우선 선별
     - Chrome 15초 멈춤 버그 방지 `keepAlive` (`10초마다 speechSynthesis.resume()`)
     - 중복/잔상 발화 방지 토큰(`speechRun`)
3. **음성-라인 속도 자동 동조**:
   - `autoVoice && isSpeaking` 상태에서는 `work` 구간 진행 속도를 자동 감속(예: `0.28x`)해 설명이 끝나기 전에 다음 설비로 넘어가지 않도록 보호한다.

---

## 3. (선택) MP4 영상 자동 캡처 레시피 (`capture_3d_video.py`)

`base_template.html`은 `window.__CAPTURE = true`가 주입되면 실시간 루프를 멈추고 `window.renderAt(t)`로만 프레임을 그린다.

```python
# Playwright로 1920x1080 30fps 프레임 캡처 후 FFmpeg 인코딩 예시
# 1) page.add_init_script("window.__CAPTURE = true;")
# 2) page.goto("http://127.0.0.1:8000/base_template.html")
# 3) total = page.evaluate("window.SIM_TOTAL_DURATION")
# 4) for i in range(int(total * 30)):
#        page.evaluate(f"window.renderAt({i / 30})")
#        page.screenshot(path=f"frames/f{i:05d}.png")
# 5) ffmpeg -framerate 30 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 out_3d.mp4
```

---

## 4. 키보드 단축키 및 접근성 표준

| 키 | 동작 |
|---|---|
| `Space` | 시뮬레이션 시작 / 일시정지 |
| `ArrowLeft` / `ArrowRight` | 이전 / 다음 공정 단계 이동 |
| `1` / `2` / `3` | 시점 프리셋 전환 (`전체` / `설비` / `공정`) |
| `R` | 시뮬레이션 리셋 |
| `V` | 현재 공정 음성 내레이션 다시 듣기 |
