#!/usr/bin/env python3
"""
kgab-video-studio 사전 자동 검수 스크립트 (preflight_check.py)

검사 항목 (K-GAB 공개물 절대 규칙 준수):
1. 절대 금지어 및 미확정 공개 표현 0건:
   - 오타/오기: K-GAP, 케이갭, 케이지에이비, 케이지-에이비, 제임스 에이 비렌
   - 공개물 금지 표현: 자격증 발급, 자격 발급, 자격 심사, 공인, 인증원 발행, 민간자격, 사단법인, 지부, 지도사
2. SSOT 참조 격리 위반 0건:
   - Claude outputs, 05_자격모듈_및_지부확장_대기함 경로 참조 금지
3. 화면 자막 길이 검사:
   - storyboard.md 내 자막 항목(띄어쓰기 포함 12자 이내) 자동 검증
4. TTS 대본 발음 검사:
   - narration_script.md [섹션 3] 내 영문 'K-GAB' 미치환 경고 ('케이 지에이비'로 치환 필요)

사용법:
  python preflight_check.py <파일_또는_프로젝트폴더>
"""

from __future__ import annotations

import re
import sys
from pathlib import Path
from typing import List, Tuple

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

# (패턴, 라벨, 설명)
BLOCKER_RULES: List[Tuple[str, str, str]] = [
    (r"K-GAP", "금지 오타", "'K-GAP' 금지 -> 'K-GAB'으로 통일"),
    (r"케이갭", "금지 발음", "'케이갭' 금지 -> '케이 지에이비'로 통일"),
    (r"케이지-?에이비", "금지 발음", "'케이지에이비/케이지-에이비' 금지 -> '케이 지에이비'(케이-지에이비)로 통일"),
    (r"제임스\s*에이\s*비렌", "학자명 오기", "'제임스 에이 비렌' 금지 -> '제임스 비렌(James E. Birren)'"),
    (r"자격증\s*발급|자격\s*발급", "공개 금지어", "민간자격 등록 완료 전 공개물 표기 금지"),
    (r"자격\s*심사|인증원\s*발행", "공개 금지어", "등록·설립 완료 전 공개물 표기 금지"),
    (r"공인(?!\s*회계)", "공개 금지어", "'공인' 표현 사용 금지"),
    (r"민간자격", "공개 금지어", "등록 완료 전 공개 영상·설명란 표기 금지"),
    (r"사단법인", "공개 금지어", "설립 완료 전 공개 영상·설명란 표기 금지"),
    (r"지도사", "구형 용어", "'지도사' 대신 '강사'로 통일"),
    (r"Claude\s*outputs", "SSOT 위반", "과거 초안 폴더(Claude outputs) 참조 금지"),
    (r"05_자격모듈_및_지부확장_대기함", "SSOT 위반", "격리 폴더(자격모듈·지부 대기함) 참조 금지"),
]

# 체크리스트·금지어 안내 문구 자체는 오탐 방지 예외 처리
META_EXEMPT_KEYWORDS = (
    "금지",
    "절대",
    "오타",
    "오기",
    "참조 금지",
    "0건",
    "제외",
    "표기 금지",
    "사용 금지",
    "미사용",
    "넣지 않",
)


def is_meta_rule_line(line: str) -> bool:
    return any(k in line for k in META_EXEMPT_KEYWORDS)


def check_file(path: Path) -> Tuple[List[str], List[str]]:
    blockers: List[str] = []
    warnings: List[str] = []
    text = path.read_text(encoding="utf-8", errors="ignore")
    lines = text.splitlines()

    for lineno, line in enumerate(lines, 1):
        if is_meta_rule_line(line):
            continue
        for pat, label, desc in BLOCKER_RULES:
            if re.search(pat, line, re.IGNORECASE):
                blockers.append(f"[{label}] {path.name}:L{lineno} -> {desc} | 원문: {line.strip()[:70]}")

    # 1) storyboard.md 자막 12자 검사
    if "storyboard" in path.name.lower():
        sub_patterns = [
            re.compile(r"[-*]\s*\*\*자막[^*]*\*\*\s*[:：]\s*[`\"'「『]?([^`\"'」』\n]+)[`\"'」』]?"),
            re.compile(r"^\|\s*\*\*자막\*\*\s*\|\s*([^|\n]+)\|"),
        ]
        for lineno, line in enumerate(lines, 1):
            for sp in sub_patterns:
                m = sp.search(line)
                if m:
                    raw_sub = m.group(1).strip()
                    # 괄호 글자수 메모(예: (11자)) 제거 후 순수 자막 길이 계산
                    clean_sub = re.sub(r"\s*\(\d+자[^)]*\)\s*$", "", raw_sub).strip(" `\"'“”‘’")
                    if clean_sub and len(clean_sub) > 12:
                        warnings.append(
                            f"[자막 길이 초과] {path.name}:L{lineno} -> {len(clean_sub)}자 (기준 12자 이내): '{clean_sub}'"
                        )

    # 2) narration_script.md [섹션 3] TTS 영문 K-GAB 미치환 검사
    if "narration" in path.name.lower():
        sec3 = re.search(r"##\s*\[섹션\s*3\].*", text, re.DOTALL)
        if sec3:
            sec3_text = sec3.group(0)
            for m in re.finditer(r"K-GAB", sec3_text, re.IGNORECASE):
                line_start = sec3_text.rfind("\n", 0, m.start()) + 1
                line_end = sec3_text.find("\n", m.end())
                sample = sec3_text[line_start : (line_end if line_end != -1 else len(sec3_text))].strip()
                if not is_meta_rule_line(sample) and "→" not in sample and "->" not in sample:
                    warnings.append(
                        f"[TTS 발음 치환 필요] {path.name} [섹션 3] -> 'K-GAB'을 '케이 지에이비'로 치환 권장 | 원문: {sample[:65]}"
                    )

    return blockers, warnings


def collect_targets(target: Path) -> List[Path]:
    if target.is_file():
        return [target]
    candidates = []
    for name in ("storyboard.md", "narration_script.md", "upload_metadata.md", "upload_metadata_template.md"):
        for p in target.rglob(name):
            if ".git" not in p.parts and "_v1_backup" not in p.parts:
                candidates.append(p)
    return sorted(set(candidates))


def main() -> int:
    if len(sys.argv) < 2:
        print("사용법: python preflight_check.py <파일_또는_프로젝트폴더>")
        return 2

    target = Path(sys.argv[1]).resolve()
    if not target.exists():
        print(f"[ERROR] 경로를 찾을 수 없습니다: {target}")
        return 2

    files = collect_targets(target)
    if not files:
        print(f"[WARN] 검사 대상 마크다운 파일(storyboard/narration/upload_metadata)이 없습니다: {target}")
        return 0

    all_blockers: List[str] = []
    all_warnings: List[str] = []
    print(f"=== K-GAB 영상 사전 자동 검수 ({len(files)}개 파일) ===")
    for f in files:
        print(f" - 검사: {f}")
        b, w = check_file(f)
        all_blockers.extend(b)
        all_warnings.extend(w)

    print("\n--- 검수 결과 ---")
    if all_blockers:
        print(f"[FAIL] BLOCKER {len(all_blockers)}건 발견:")
        for item in all_blockers:
            print("  *", item)
    else:
        print("[PASS] BLOCKER 0건 (금지어 · 오기 · SSOT 격리 전 항목 통과)")

    if all_warnings:
        print(f"[WARN] 권고 확인 {len(all_warnings)}건:")
        for item in all_warnings:
            print("  -", item)
    else:
        print("[PASS] 경고 0건 (자막 12자 · TTS '케이 지에이비' 치환 통과)")

    return 1 if all_blockers else 0


if __name__ == "__main__":
    sys.exit(main())
