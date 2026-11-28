/* View 1: Main Landing Page + 1기 오픈강좌/B2G 신청 모달 */
window.KGAB = window.KGAB || {};

window.KGAB.landingView = (function () {
  var activeTriKey = "certifier";

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTriangleDetail(key) {
    var item = window.KGAB.platformData.triangle[key];
    if (!item) return "";
    return (
      '<span class="badge badge-navy">' + escapeHtml(item.tag) + "</span>" +
      '<h3 style="margin-top:12px; font-family:var(--font-serif); font-size:1.35rem;">' + escapeHtml(item.name) + "</h3>" +
      '<p style="color:var(--ink-700); margin-top:6px;">' + escapeHtml(item.summary) + "</p>" +
      '<ul class="tri-detail-list">' +
      item.roles.map(function (r) { return "<li>" + escapeHtml(r) + "</li>"; }).join("") +
      "</ul>"
    );
  }

  function render(container) {
    var data = window.KGAB.platformData;

    container.innerHTML =
      /* 1. HERO */
      '<section class="hero">' +
      '  <div class="container">' +
      '    <div class="hero-grid">' +
      '      <div>' +
      '        <span class="hero-quote">“노인 한 사람의 삶은 거대한 도서관 하나와 같다”</span>' +
      '        <h1 class="hero-title">내 목소리로 쓰는 평범한 삶의 위대한 기록,<br><span>K-GAB</span> 인류생애사 플랫폼</h1>' +
      '        <p class="hero-lead">제임스 비렌(James E. Birren)의 지시적 자서전(GAB) 이론에 <strong>스마트폰 음성 구술(STT)</strong>과 <strong>지능형 서기(Intelligent Scribe)</strong> 서사 평준화 엔진을 결합해, 고령층 누구나 10주 만에 1인 1권 실물 자서전을 완성하고 인류 보편의 생활사를 공적 자산으로 아카이빙합니다.</p>' +
      '        <div class="hero-cta-row">' +
      '          <button class="btn btn-primary btn-lg" data-nav="studio">🎙️ 수강생 AI 자서전 체험하기</button>' +
      '          <button class="btn btn-outline btn-lg" data-nav="dashboard">⏱️ 강사 120분 관제 대시보드</button>' +
      '          <button class="btn btn-gold btn-lg" id="hero-apply-btn">📋 1기 오픈강좌 · B2G 도입 신청</button>' +
      '        </div>' +
      '        <div class="kpi-strip">' +
      '          <div class="kpi-chip"><strong>120분 수업 완결</strong><span>1분 낭독 · 당일 소재 보태기</span></div>' +
      '          <div class="kpi-chip"><strong>1인 1권 POD 출간</strong><span>ISBN · ePub3 동시 발행</span></div>' +
      '          <div class="kpi-chip"><strong>AI 비학습 전수 점검</strong><span>ZDR 보안 · 사실 왜곡 금지</span></div>' +
      '          <div class="kpi-chip"><strong>2권 우선 분권 체계</strong><span>강사 가이드 · 실전서 통합</span></div>' +
      '        </div>' +
      '      </div>' +
      '      <div class="hero-visual-card">' +
      '        <h3 class="hero-visual-title">K-GAB 4단계 AI 아카이빙 파이프라인</h3>' +
      '        <div class="pipeline-steps">' +
      '          <div class="pipeline-item"><div class="pipeline-num">1</div><div><strong>오감 질문 체크 & 스마트폰 STT 구술</strong><p>2인 1조 핑퐁 구술 및 1차 구술 자동 정제(간투사·반복어·오탈자)</p></div></div>' +
      '          <div class="pipeline-item"><div class="pipeline-num">2</div><div><strong>지능형 서기 평준화 & 맞춤 제목 3종</strong><p>AI 비학습(ZDR)·사실 왜곡 금지 원칙 아래 1,200~1,500자 수필화</p></div></div>' +
      '          <div class="pipeline-item"><div class="pipeline-num">3</div><div><strong>문단 Red Pen · 1분 원석 낭독 · 소재 보태기</strong><p>직접 인라인 편집과 당일 소재 보태기로 저자 소유권(Mastery) 확정</p></div></div>' +
      '          <div class="pipeline-item"><div class="pipeline-num">4</div><div><strong>무재고 POD 출간 & 4차원 비식별 DB</strong><p>신국판 종이책·ePub3 출간 및 동의 기반 Living Archive 적재</p></div></div>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</section>' +

      /* 2. CORE TECH STACK */
      '<section class="section">' +
      '  <div class="container">' +
      '    <div class="section-header">' +
      '      <div class="section-eyebrow">SOLUTION · TECHNOLOGY MOAT</div>' +
      '      <h2 class="section-title">단순 강의·출판이 아닌 4대 핵심 에듀테크·AI 기술 스택</h2>' +
      '      <p class="section-desc">K-GAB은 고령층의 디지털 장벽 해소, AI 대필 저작권 논란 차단, 프라이버시 보호, 생애사 데이터 자산화를 소프트웨어 파이프라인으로 통합했습니다.</p>' +
      '    </div>' +
      '    <div class="tech-grid">' +
      data.techModules.map(function (m) {
        return (
          '<article class="tech-card">' +
          '  <div class="tech-icon">' + m.icon + '</div>' +
          '  <span class="badge badge-gold" style="width:fit-content;">' + escapeHtml(m.step) + '</span>' +
          '  <h3 style="font-size:1.05rem;">' + escapeHtml(m.title) + '</h3>' +
          '  <p style="font-size:0.88rem; color:var(--ink-500); margin:0;">' + escapeHtml(m.desc) + '</p>' +
          '</article>'
        );
      }).join("") +
      '    </div>' +
      '  </div>' +
      '</section>' +

      /* 3. TRIANGLE GOVERNANCE */
      '<section class="section section-alt">' +
      '  <div class="container">' +
      '    <div class="section-header">' +
      '      <div class="section-eyebrow">GOVERNANCE · TWO-TRACK TRIANGLE</div>' +
      '      <h2 class="section-title">[시니어리부트팩토리 – K-GAB 인생회고인증원 – 리부터스 클럽]</h2>' +
      '      <p class="section-desc">영리 법인의 기민한 사업화 역량, 사단법인의 학술·자격 공신력, 수료생 자조 동문 커뮤니티가 상호 시너지를 창출하는 영리·비영리 투트랙 트라이앵글 구조입니다. 각 주체를 클릭해 상세 역할을 확인하세요.</p>' +
      '    </div>' +
      '    <div class="triangle-layout">' +
      '      <div class="triangle-stage">' +
      '        <svg class="triangle-svg-lines" viewBox="0 0 500 340" preserveAspectRatio="none" aria-hidden="true">' +
      '          <line x1="250" y1="75" x2="125" y2="255" stroke="#B8862D" stroke-width="2.5" stroke-dasharray="6 5" />' +
      '          <line x1="250" y1="75" x2="375" y2="255" stroke="#B8862D" stroke-width="2.5" stroke-dasharray="6 5" />' +
      '          <line x1="145" y1="275" x2="355" y2="275" stroke="#1B2A4A" stroke-width="2.5" stroke-dasharray="6 5" />' +
      '        </svg>' +
      '        <button class="tri-node ' + (activeTriKey === "certifier" ? "active" : "") + '" data-tri="certifier">' +
      '          <strong>🏛️ K-GAB 인생회고인증원</strong>' +
      '          <span>사단법인 · 학술 감수 · 3단계 자격 검정</span>' +
      '        </button>' +
      '        <div style="position:relative; z-index:2; font-size:0.78rem; font-weight:800; color:var(--gold-700); background:var(--gold-100); padding:4px 12px; border-radius:999px; border:1px solid var(--gold-200);">영리 · 비영리 투트랙 시너지</div>' +
      '        <div class="tri-bottom-row">' +
      '          <button class="tri-node ' + (activeTriKey === "factory" ? "active" : "") + '" data-tri="factory">' +
      '            <strong>🚀 시니어리부트팩토리</strong>' +
      '            <span>이비씨에듀 · 리부트북스 · B2G · POD</span>' +
      '          </button>' +
      '          <button class="tri-node ' + (activeTriKey === "club" ? "active" : "") + '" data-tri="club">' +
      '            <strong>🤝 리부터스 클럽</strong>' +
      '            <span>수료생 자조 동문회 · 낭독회 · 아카이브</span>' +
      '          </button>' +
      '        </div>' +
      '      </div>' +
      '      <div class="tri-detail-panel" id="tri-detail-panel">' + renderTriangleDetail(activeTriKey) + '</div>' +
      '    </div>' +
      '  </div>' +
      '</section>' +

      /* 4. 2-BOOK PRIORITY SERIES (+ WORKBOOK EXPANSION) + POD 4-TIER BM */
      '<section class="section">' +
      '  <div class="container">' +
      '    <div class="section-header">' +
      '      <div class="section-eyebrow">2-BOOK PRIORITY SPLIT (+ WORKBOOK) & POD 4-TIER BM</div>' +
      '      <h2 class="section-title">출판 2권 우선 분권 체계(+워크북 확장) 및 무재고 POD 4단계 수익 모델</h2>' +
      '      <p class="section-desc">당분간 제1권(강사 가이드)과 제2권(실전서 · 활동 서식 통합)의 2권 분권 체제로 우선 출간하고, 과정 개설 후 제3권(워크북)을 별책 확장합니다. 교보 퍼플·부크크 무재고 POD와 ePub3로 재고 리스크 없는 4단계 수익 구조를 완성했습니다.</p>' +
      '    </div>' +
      '    <div class="books-grid">' +
      data.books.map(function (b) {
        return (
          '<article class="book-card">' +
          '  <div class="book-cover ' + b.volClass + '">' +
          '    <span class="book-cover-vol">' + escapeHtml(b.volLabel) + '</span>' +
          '    <h3 class="book-cover-title">' + escapeHtml(b.title) + '</h3>' +
          '    <div class="book-cover-sub">' + escapeHtml(b.subtitle) + '</div>' +
          '  </div>' +
          '  <div class="book-body">' +
          '    <div style="font-size:0.78rem; font-weight:700; color:var(--navy-700); background:var(--bg-navy-soft); padding:6px 10px; border-radius:8px;">' + escapeHtml(b.spec) + '</div>' +
          '    <ul class="book-meta-list">' +
          b.bullets.map(function (item) { return "<li>" + escapeHtml(item) + "</li>"; }).join("") +
          '    </ul>' +
          '  </div>' +
          '</article>'
        );
      }).join("") +
      '    </div>' +
      '    <div class="pod-strip">' +
      data.podTiers.map(function (p) {
        return (
          '<div class="pod-card">' +
          '  <span class="badge badge-navy">' + escapeHtml(p.stage) + '</span>' +
          '  <div class="pod-price">' + escapeHtml(p.price) + '</div>' +
          '  <strong style="display:block; font-size:0.92rem; margin-bottom:4px;">' + escapeHtml(p.title) + '</strong>' +
          '  <p style="font-size:0.82rem; color:var(--ink-500); margin:0;">' + escapeHtml(p.detail) + '</p>' +
          '</div>'
        );
      }).join("") +
      '    </div>' +
      '  </div>' +
      '</section>' +

      /* 5. 3-TIER QUALIFICATION ROADMAP & FOUNDER BANNER */
      '<section class="section section-alt">' +
      '  <div class="container">' +
      '    <div class="section-header">' +
      '      <div class="section-eyebrow">SCALE-UP · QUALIFICATION & BRANCH</div>' +
      '      <h2 class="section-title">3단계 민간자격 검정 로드맵 및 전국 지부(Branch) 확장 체계</h2>' +
      '      <p class="section-desc">사단법인 K-GAB 인생회고인증원의 정량 평가 기준(부록 E-3 7대 영역 21점 척도 루브릭)으로 강사 품질을 보증하고, 신중년 전문 일자리와 전국 시·군·구 지부망으로 확장합니다.</p>' +
      '    </div>' +
      '    <div class="qual-grid">' +
      data.qualifications.map(function (q) {
        return (
          '<article class="qual-card ' + q.tierClass + '">' +
          '  <span class="badge badge-gold">' + escapeHtml(q.level) + '</span>' +
          '  <h3 style="margin-top:10px; font-size:1.18rem;">' + escapeHtml(q.title) + '</h3>' +
          '  <p style="font-size:0.88rem; color:var(--ink-700); margin:8px 0 12px;">' + escapeHtml(q.role) + '</p>' +
          '  <div style="font-size:0.8rem; font-weight:800; color:var(--navy-800); margin-bottom:6px;">이수 및 검정 요건</div>' +
          '  <ul class="book-meta-list">' +
          q.requirements.map(function (req) { return "<li>" + escapeHtml(req) + "</li>"; }).join("") +
          '  </ul>' +
          '</article>'
        );
      }).join("") +
      '    </div>' +

      '    <div class="founder-banner">' +
      '      <div>' +
      '        <span class="badge badge-gold">FOUNDER & CONTENT ARCHITECT</span>' +
      '        <h3 style="margin-top:10px;">정승일 박사 — 대기업 HRD·출판 31년 실무와 KCI 학술 검증의 결합</h3>' +
      '        <p style="color:rgba(255,255,255,0.84); font-size:0.92rem; margin:6px 0 0;">교보생명 17년(HRD)과 교보문고 14년(출판·도서 유통)의 현장 전문성에, 한양대 경영학 박사·연세대 교육대학원 석사(우수논문상) 및 KCI 등재지 논문 2편(『배움학 연구』 2012, 『Andragogy Today』 2020)의 학술 근거를 더해 K-GAB 표준 체계를 정립했습니다.</p>' +
      '        <div class="founder-pills">' +
      '          <span class="founder-pill">교보생명 17년 · 교보문고 14년</span>' +
      '          <span class="founder-pill">한양대 경영학 박사 · 연세대 교육학 석사</span>' +
      '          <span class="founder-pill">KCI 등재지 논문 2편</span>' +
      '          <span class="founder-pill">한국노년교육학회 이사 · 사회복지사 1급 · 평생교육사</span>' +
      '        </div>' +
      '      </div>' +
      '      <div style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.18); border-radius:16px; padding:20px;">' +
      '        <strong style="display:block; color:#F7E4BA; margin-bottom:8px;">1기 오픈강좌 · B2G 공공기관 시범 도입 모집</strong>' +
      '        <p style="font-size:0.84rem; color:rgba(255,255,255,0.82); margin-bottom:14px;">공공도서관·노인종합복지관·평생교육원 맞춤형 10주 프로그램(1인 1권 실물 출간) 및 3급 퍼실리테이터 1기 사전 신청을 접수 중입니다.</p>' +
      '        <button class="btn btn-gold" style="width:100%;" id="banner-apply-btn">📩 1기 오픈강좌 / 기관 도입 신청하기</button>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</section>';

    /* Bind Triangle Interactive Nodes */
    container.querySelectorAll(".tri-node").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTriKey = btn.getAttribute("data-tri");
        container.querySelectorAll(".tri-node").forEach(function (n) {
          n.classList.toggle("active", n.getAttribute("data-tri") === activeTriKey);
        });
        var panel = document.getElementById("tri-detail-panel");
        if (panel) panel.innerHTML = renderTriangleDetail(activeTriKey);
      });
    });

    /* Bind Nav CTA buttons */
    container.querySelectorAll("[data-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        window.KGAB.app.navigate(btn.getAttribute("data-nav"));
      });
    });

    /* Bind Apply Modal Triggers */
    var heroApply = document.getElementById("hero-apply-btn");
    var bannerApply = document.getElementById("banner-apply-btn");
    if (heroApply) heroApply.addEventListener("click", openApplyModal);
    if (bannerApply) bannerApply.addEventListener("click", openApplyModal);
  }

  function openApplyModal() {
    var savedList = [];
    try {
      savedList = JSON.parse(localStorage.getItem("kgab_applications") || "[]");
    } catch (e) {
      savedList = [];
    }

    var bodyHtml =
      '<p style="color:var(--ink-500); font-size:0.9rem; margin-bottom:16px;">1기 K-GAB 오픈강좌(3급 퍼실리테이터 양성과정 / 시니어 자서전 체험반) 또는 공공기관(도서관·복지관·평생교육원) B2G 시범 사업 도입 문의를 남겨 주시면 표준 제안서를 발송해 드립니다.</p>' +
      '<form id="kgab-apply-form">' +
      '  <div class="form-grid">' +
      '    <div class="form-group"><label for="app-type">신청 유형</label>' +
      '      <select id="app-type" class="form-control">' +
      '        <option value="1기 3급 퍼실리테이터 양성과정">1기 3급 퍼실리테이터 양성과정 (강사 지원)</option>' +
      '        <option value="1기 시니어 자서전 오픈강좌">1기 시니어 자서전 오픈강좌 (수강생)</option>' +
      '        <option value="B2G 공공기관 10주 프로그램 도입">B2G 공공기관 도입 문의 (도서관·복지관·지자체)</option>' +
      '        <option value="광역 지부(Branch) 개설 상담">전국 지부(Branch) 개설 상담</option>' +
      '      </select>' +
      '    </div>' +
      '    <div class="form-group"><label for="app-name">성함 / 담당자명 *</label><input id="app-name" class="form-control" required placeholder="예: 홍길동"></div>' +
      '    <div class="form-group"><label for="app-org">소속 기관 (선택)</label><input id="app-org" class="form-control" placeholder="예: ○○구립도서관 / 개인"></div>' +
      '    <div class="form-group"><label for="app-phone">연락처 *</label><input id="app-phone" class="form-control" required placeholder="010-0000-0000"></div>' +
      '    <div class="form-group full"><label for="app-memo">문의 사항</label><textarea id="app-memo" class="form-control" rows="3" placeholder="희망 일정, 예상 인원(15~20명 기준) 등을 자유롭게 적어 주세요."></textarea></div>' +
      '  </div>' +
      '  <div style="margin-top:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
      '    <span style="font-size:0.8rem; color:var(--emerald-700); font-weight:700;">🔒 수집 최소화 원칙 준수 · 상담 목적 외 미사용</span>' +
      '    <button type="submit" class="btn btn-primary">신청서 접수하기</button>' +
      '  </div>' +
      '</form>' +
      (savedList.length > 0
        ? '<div style="margin-top:20px; padding-top:16px; border-top:1px solid var(--border-subtle);">' +
          '<strong style="font-size:0.86rem; color:var(--navy-800);">최근 이 브라우저에서 접수된 신청 내역 (' + savedList.length + '건)</strong>' +
          '<div style="margin-top:8px; display:flex; flex-direction:column; gap:6px;">' +
          savedList.slice(-3).reverse().map(function (s) {
            return '<div style="font-size:0.82rem; background:var(--bg-paper); padding:8px 12px; border-radius:8px;">[' + escapeHtml(s.ticketId) + '] ' + escapeHtml(s.type) + ' · ' + escapeHtml(s.name) + ' (' + escapeHtml(s.date) + ')</div>';
          }).join("") +
          '</div></div>'
        : "");

    window.KGAB.app.openModal("📋 K-GAB 1기 오픈강좌 및 B2G 도입 사전 신청", bodyHtml, false);

    var form = document.getElementById("kgab-apply-form");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var rec = {
          ticketId: "KGAB-" + String(Date.now()).slice(-5),
          type: document.getElementById("app-type").value,
          name: document.getElementById("app-name").value.trim(),
          org: document.getElementById("app-org").value.trim(),
          phone: document.getElementById("app-phone").value.trim(),
          memo: document.getElementById("app-memo").value.trim(),
          date: new Date().toLocaleDateString("ko-KR")
        };
        savedList.push(rec);
        try {
          localStorage.setItem("kgab_applications", JSON.stringify(savedList));
        } catch (err) {}
        window.KGAB.app.closeModal();
        window.KGAB.app.toast("접수 완료 [" + rec.ticketId + "] — " + rec.name + "님의 신청이 등록되었습니다.", "emerald");
      });
    }
  }

  return {
    render: render,
    openApplyModal: openApplyModal
  };
})();
