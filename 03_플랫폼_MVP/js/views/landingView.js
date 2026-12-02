/* View 1: Main Landing Page (#landing) — Living Textbook Architecture (시리즈 01·02·03 × #studio × #dashboard) */
window.KGAB = window.KGAB || {};

window.KGAB.landingView = (function () {
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getBlockClass(weekNum) {
    if (weekNum <= 3) return "blk-1";
    if (weekNum <= 6) return "blk-2";
    if (weekNum <= 8) return "blk-3";
    return "blk-4";
  }

  function splitTitleParts(rawTitle) {
    var text = String(rawTitle || "");
    var idx = text.indexOf(":");
    if (idx === -1) return { head: text, detail: "" };
    return {
      head: text.slice(0, idx).trim(),
      detail: text.slice(idx + 1).trim()
    };
  }

  function render(container) {
    var data = window.KGAB.platformData || {};
    var hero = data.hero || {};
    var seriesBooks = data.seriesBooks || data.books || [];
    var methodology = data.methodology || [];
    var blocks = data.curriculumBlocks || [];
    var curriculum = window.KGAB.curriculumData || [];

    var primaryCta = hero.primaryCta || { label: "✍️ 저자 집필실 (나의 한 권 쓰기) 시작하기", sub: "시리즈 01 연동 · #studio", route: "studio" };
    var secondaryCta = hero.secondaryCta || { label: "⏱️ 강사 대시보드 열기", sub: "시리즈 02·03 연동 · #dashboard", route: "dashboard" };

    container.innerHTML =
      /* =======================================================
         SECTION 1: HERO — 책과 웹이 하나로 작동하는 살아있는 교과서
         ======================================================= */
      '<section class="hero" id="landing-hero">' +
      '  <div class="container">' +
      '    <div class="hero-grid">' +
      '      <div class="hero-copy">' +
      '        <div class="hero-eyebrow-row">' +
      '          <span class="hero-quote">' + escapeHtml(hero.quote || "“노인 한 사람의 삶은 거대한 도서관 하나와 같다”") + '</span>' +
      '        </div>' +
      '        <div class="hero-concept-pill">' + escapeHtml(hero.badge || "K-GAB LIVING TEXTBOOK · 책과 웹이 하나로 작동하는 살아있는 교과서") + '</div>' +
      '        <h1 class="hero-title">' +
                 escapeHtml(hero.titleLine1 || "책과 웹이 하나로 작동하는") + '<br>' +
      '          <span>' + escapeHtml(hero.titleHighlight || "살아있는 AI 자서전 교과서") + '</span>' +
      '        </h1>' +
      '        <p class="hero-lead">' + escapeHtml(hero.lead || "") + '</p>' +
      '        <div class="hero-cta-dual" role="group" aria-label="주요 진입 버튼">' +
      '          <button type="button" class="btn btn-primary btn-lg cta-dual-btn" data-nav="' + escapeHtml(primaryCta.route) + '">' +
      '            <span class="cta-main-label">' + escapeHtml(primaryCta.label) + '</span>' +
      '            <span class="cta-sub-label">' + escapeHtml(primaryCta.sub) + '</span>' +
      '          </button>' +
      '          <button type="button" class="btn btn-outline btn-lg cta-dual-btn cta-dual-secondary" data-nav="' + escapeHtml(secondaryCta.route) + '">' +
      '            <span class="cta-main-label">' + escapeHtml(secondaryCta.label) + '</span>' +
      '            <span class="cta-sub-label">' + escapeHtml(secondaryCta.sub) + '</span>' +
      '          </button>' +
      '        </div>' +
      '        <div class="kpi-strip">' +
                 (hero.kpis || []).map(function (k) {
                   return (
                     '<div class="kpi-chip">' +
                     '  <strong>' + escapeHtml(k.value) + '</strong>' +
                     '  <span>' + escapeHtml(k.label) + '</span>' +
                     '</div>'
                   );
                 }).join("") +
      '        </div>' +
      '      </div>' +

      '      <aside class="hero-visual-card" aria-label="도서 3부작과 웹 플랫폼 실시간 연동 구조">' +
      '        <div class="hero-visual-header">' +
      '          <span class="hero-visual-kicker">BOOK × WEB LIVE SYNC</span>' +
      '          <h2 class="hero-visual-title">책의 목차가 곧 웹의 실행 화면입니다</h2>' +
      '        </div>' +
      '        <div class="pipeline-steps">' +
                 (hero.syncNodes || []).map(function (node) {
                   return (
                     '<div class="pipeline-item">' +
                     '  <div class="pipeline-num">' + escapeHtml(node.num) + '</div>' +
                     '  <div>' +
                     '    <span class="pipeline-tag">' + escapeHtml(node.tag) + '</span>' +
                     '    <strong>' + escapeHtml(node.title) + '</strong>' +
                     '    <p>' + escapeHtml(node.desc) + '</p>' +
                     '  </div>' +
                     '</div>'
                   );
                 }).join("") +
      '        </div>' +
      '        <div class="hero-visual-footer">' +
      '          <span>🔒 AI 학습 데이터 비학습(ZDR) 전수 점검 기본 적용</span>' +
      '        </div>' +
      '      </aside>' +
      '    </div>' +
      '  </div>' +
      '</section>' +

      /* =======================================================
         SECTION 2: 완성 도서 3부작 아키텍처 (시리즈 01·02·03)
         ======================================================= */
      '<section class="section" id="landing-trilogy">' +
      '  <div class="container">' +
      '    <div class="section-header">' +
      '      <div class="section-eyebrow">COMPLETE TRILOGY ARCHITECTURE · 시리즈 01 · 02 · 03</div>' +
      '      <h2 class="section-title">완성 도서 3부작 유기적 연결 아키텍처</h2>' +
      '      <p class="section-desc">수강생의 10주 실습 교재(<strong>시리즈 01</strong>), 강사의 이론·현장 기술·부록 기준서(<strong>시리즈 02</strong>), 교실 120분 실전 대본과 현장 요약 카드(<strong>시리즈 03</strong>)가 하나의 교육 생태계로 맞물려 작동합니다.</p>' +
      '    </div>' +

      '    <div class="trilogy-bridge" aria-label="시리즈 01·02·03 유기적 연결 흐름">' +
      '      <div class="trilogy-bridge-node is-s1"><strong>시리즈 01</strong><span>수강생·독학용 10주 교재</span></div>' +
      '      <div class="trilogy-bridge-arrow" aria-hidden="true">⇄</div>' +
      '      <div class="trilogy-bridge-node is-s2"><strong>시리즈 02</strong><span>강사용 이론·기술·부록 A~E</span></div>' +
      '      <div class="trilogy-bridge-arrow" aria-hidden="true">⇄</div>' +
      '      <div class="trilogy-bridge-node is-s3"><strong>시리즈 03</strong><span>강사용 10주 120분 교안</span></div>' +
      '    </div>' +

      '    <div class="books-grid trilogy-grid">' +
             seriesBooks.map(function (b, idx) {
               return (
                 '<article class="book-card trilogy-card">' +
                 '  <div class="book-cover ' + escapeHtml(b.volClass) + '">' +
                 '    <div class="book-cover-top">' +
                 '      <span class="book-cover-vol">' + escapeHtml(b.seriesCode) + '</span>' +
                 '      <span class="book-role-pill">' + escapeHtml(b.roleBadge) + '</span>' +
                 '    </div>' +
                 '    <h3 class="book-cover-title">' + escapeHtml(b.title) + '</h3>' +
                 '    <div class="book-cover-sub">' + escapeHtml(b.subtitle) + '</div>' +
                 '  </div>' +
                 '  <div class="book-body">' +
                 '    <div class="book-conn-row">' +
                 '      <span class="badge badge-gold">' + escapeHtml(b.connectionNote || ("STEP 0" + (idx + 1))) + '</span>' +
                 '    </div>' +
                 '    <div class="book-spec-box">' + escapeHtml(b.spec) + '</div>' +
                 '    <ul class="book-meta-list">' +
                        (b.bullets || []).map(function (item) {
                          return "<li>" + escapeHtml(item) + "</li>";
                        }).join("") +
                 '    </ul>' +
                 '    <div class="book-card-footer">' +
                 '      <button type="button" class="btn btn-outline btn-sm book-sync-btn" data-nav="' + escapeHtml(b.webRoute || "studio") + '">' +
                          escapeHtml(b.webLinkLabel || "웹 화면 바로가기") + ' →' +
                 '      </button>' +
                 '    </div>' +
                 '  </div>' +
                 '</article>'
               );
             }).join("") +
      '    </div>' +
      '  </div>' +
      '</section>' +

      /* =======================================================
         SECTION 3: K-GAB 핵심 방법론 (3단계 프로세스)
         ======================================================= */
      '<section class="section section-alt" id="landing-methodology">' +
      '  <div class="container">' +
      '    <div class="section-header">' +
      '      <div class="section-eyebrow">CORE METHODOLOGY · 3-STEP AUTHENTICITY LOOP</div>' +
      '      <h2 class="section-title">K-GAB 핵심 방법론: 원문 진정성 3단계 프로세스</h2>' +
      '      <p class="section-desc">AI가 대신 써 주는 대필이 아닙니다. <strong>3분 에너지 좌표 진단</strong>으로 안전한 회고를 열고, <strong>지능형 필사 비서</strong>가 말한 사실만 정리한 뒤, 저자 스스로 <strong>빨간 펜 3단어 수술</strong>로 진짜 내 목소리를 되찾습니다.</p>' +
      '    </div>' +

      '    <div class="method-grid">' +
             methodology.map(function (m, idx) {
               var pillarsHtml = "";
               if (Array.isArray(m.pillars) && m.pillars.length > 0) {
                 pillarsHtml =
                   '<div class="redpen-pillars" aria-label="빨간 펜 3단어 수술 3대 점검 기준">' +
                   m.pillars.map(function (p) {
                     return (
                       '<div class="redpen-pillar-chip">' +
                       '  <strong>' + escapeHtml(p.name) + '</strong>' +
                       '  <span>' + escapeHtml(p.desc) + '</span>' +
                       '</div>'
                     );
                   }).join("") +
                   '</div>';
               }
               return (
                 '<article class="method-card ' + escapeHtml(m.accentClass || "") + '">' +
                 '  <div class="method-card-top">' +
                 '    <div class="method-icon">' + m.icon + '</div>' +
                 '    <span class="badge ' + (idx === 2 ? "badge-red" : idx === 1 ? "badge-navy" : "badge-emerald") + '">' + escapeHtml(m.stepLabel) + '</span>' +
                 '  </div>' +
                 '  <h3 class="method-title">' + escapeHtml(m.title) + '</h3>' +
                 '  <p class="method-summary">' + escapeHtml(m.summary) + '</p>' +
                    pillarsHtml +
                 '  <ul class="method-list">' +
                      (m.highlights || []).map(function (h) {
                        return "<li>" + escapeHtml(h) + "</li>";
                      }).join("") +
                 '  </ul>' +
                 '  <div class="method-outcome">' +
                 '    <span>핵심 성과</span>' +
                 '    <strong>' + escapeHtml(m.outcomeTag) + '</strong>' +
                 '  </div>' +
                 '</article>'
               );
             }).join("") +
      '    </div>' +
      '  </div>' +
      '</section>' +

      /* =======================================================
         SECTION 4: 10주 커리큘럼 프리뷰 로드맵 (#studio 주차 딥링크)
         ======================================================= */
      '<section class="section" id="landing-curriculum">' +
      '  <div class="container">' +
      '    <div class="section-header curriculum-header-row">' +
      '      <div>' +
      '        <div class="section-eyebrow">10-WEEK CURRICULUM ROADMAP · CLICK TO LAUNCH #STUDIO</div>' +
      '        <h2 class="section-title">10주 생애 회고 커리큘럼 한눈에 보기</h2>' +
      '        <p class="section-desc">원하는 주차를 누르면 <strong>저자 집필실(#studio)</strong>의 해당 주차 오감 질문과 지능형 필사 비서 집필 화면으로 바로 연결됩니다.</p>' +
      '      </div>' +
      '      <div class="block-legend" aria-label="4개 커리큘럼 블록 구성">' +
               blocks.map(function (blk) {
                 return (
                   '<span class="block-legend-pill ' + escapeHtml(blk.colorClass) + '">' +
                   '  <strong>' + escapeHtml(blk.weeks) + '</strong> ' + escapeHtml(blk.label.replace(/^블록 \d · /, "")) +
                   '</span>'
                 );
               }).join("") +
      '      </div>' +
      '    </div>' +

      '    <div class="roadmap-grid" role="list" aria-label="1주차부터 10주차까지 커리큘럼 카드">' +
             curriculum.map(function (w) {
               var parts = splitTitleParts(w.title);
               var blkClass = getBlockClass(w.week);
               return (
                 '<button type="button" class="roadmap-card ' + blkClass + '" role="listitem" data-studio-week="' + w.week + '" aria-label="' + w.week + '주차 ' + escapeHtml(w.title) + ' 체험관 열기">' +
                 '  <div class="roadmap-card-head">' +
                 '    <span class="roadmap-week-badge">' + w.week + '주차</span>' +
                 '    <span class="roadmap-block-tag">' + escapeHtml(String(w.block || "").replace(/^블록 \d · /, "")) + '</span>' +
                 '  </div>' +
                 '  <h3 class="roadmap-card-title">' + escapeHtml(parts.head) + '</h3>' +
                    (parts.detail ? '<p class="roadmap-card-detail">' + escapeHtml(parts.detail) + '</p>' : '') +
                 '  <div class="roadmap-card-sub">' + escapeHtml(w.subtitle) + '</div>' +
                 '  <div class="roadmap-card-cta">' +
                 '    <span>집필실 바로가기</span>' +
                 '    <span aria-hidden="true">→</span>' +
                 '  </div>' +
                 '</button>'
               );
             }).join("") +
      '    </div>' +

      /* Bottom Living Textbook Action Banner */
      '    <div class="founder-banner landing-action-banner">' +
      '      <div>' +
      '        <span class="badge badge-gold">K-GAB LIVING TEXTBOOK · 지금 바로 체험하세요</span>' +
      '        <h3 style="margin-top:10px;">책 한 권의 깊이, 웹 플랫폼의 생생한 현장 실행력</h3>' +
      '        <p style="color:rgba(255,255,255,0.86); font-size:0.93rem; margin:6px 0 0;">공공도서관·노인종합복지관·평생교육원 맞춤형 10주 프로그램과 강사 120분 표준 수업 도구를 지금 바로 직접 눌러 보며 경험하실 수 있습니다.</p>' +
      '        <div class="founder-pills">' +
      '          <span class="founder-pill">시리즈 01·02·03 완결 체계</span>' +
      '          <span class="founder-pill">지능형 필사 비서 · AI 비학습(ZDR)</span>' +
      '          <span class="founder-pill">빨간 펜 3단어 수술</span>' +
      '          <span class="founder-pill">120분 표준 시간표 · 부록 E-3 수료 평가표</span>' +
      '        </div>' +
      '      </div>' +
      '      <div class="landing-banner-actions">' +
      '        <button type="button" class="btn btn-gold" data-nav="studio">✍️ 저자 집필실 (나의 한 권 쓰기)</button>' +
      '        <button type="button" class="btn btn-banner-ghost" data-nav="dashboard">⏱️ 강사 대시보드 열기</button>' +
      '        <button type="button" class="btn btn-banner-subtle" id="banner-apply-btn">📩 오픈강좌 · 기관 도입 문의</button>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</section>';

    /* Bind Dual & Quick Nav CTA buttons */
    container.querySelectorAll("[data-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        window.KGAB.app.navigate(btn.getAttribute("data-nav"));
      });
    });

    /* Bind 10-Week Curriculum Preview Cards -> Deep-Link to #studio target week */
    container.querySelectorAll("[data-studio-week]").forEach(function (card) {
      card.addEventListener("click", function () {
        var weekNum = parseInt(card.getAttribute("data-studio-week"), 10);
        if (!weekNum) return;
        var matched = curriculum.find(function (item) { return item.week === weekNum; });
        window.KGAB.app.navigate("studio", { week: weekNum });
        if (window.KGAB.app && window.KGAB.app.toast && matched) {
          window.KGAB.app.toast(weekNum + "주차 「" + splitTitleParts(matched.title).head + "」 저자 집필실로 이동했습니다.", "emerald");
        }
      });
    });

    /* Bind Inquiry Modal Trigger */
    var bannerApply = document.getElementById("banner-apply-btn");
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
      '<p style="color:var(--ink-500); font-size:0.9rem; margin-bottom:16px;">K-GAB 시니어 자서전 10주 오픈강좌, 강사 양성과정 또는 공공기관(도서관·복지관·평생교육원) 프로그램 도입 문의를 남겨 주시면 안내 자료를 보내 드립니다.</p>' +
      '<form id="kgab-apply-form">' +
      '  <div class="form-grid">' +
      '    <div class="form-group"><label for="app-type">문의 유형</label>' +
      '      <select id="app-type" class="form-control">' +
      '        <option value="시니어 자서전 10주 오픈강좌">시니어 자서전 10주 오픈강좌 (수강생)</option>' +
      '        <option value="K-GAB 강사 양성과정">K-GAB 강사 양성과정 (강사 지원)</option>' +
      '        <option value="공공기관 10주 프로그램 도입">공공기관 10주 프로그램 도입 문의 (도서관·복지관·평생교육원)</option>' +
      '      </select>' +
      '    </div>' +
      '    <div class="form-group"><label for="app-name">성함 / 담당자명 *</label><input id="app-name" class="form-control" required placeholder="예: 홍길동"></div>' +
      '    <div class="form-group"><label for="app-org">소속 기관 (선택)</label><input id="app-org" class="form-control" placeholder="예: ○○구립도서관 / 개인"></div>' +
      '    <div class="form-group"><label for="app-phone">연락처 *</label><input id="app-phone" class="form-control" required placeholder="010-0000-0000"></div>' +
      '    <div class="form-group full"><label for="app-memo">문의 사항</label><textarea id="app-memo" class="form-control" rows="3" placeholder="희망 일정, 예상 인원(15~20명 기준) 등을 자유롭게 적어 주세요."></textarea></div>' +
      '  </div>' +
      '  <div style="margin-top:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
      '    <span style="font-size:0.8rem; color:var(--emerald-700); font-weight:700;">🔒 수집 최소화 원칙 준수 · 상담 목적 외 미사용</span>' +
      '    <button type="submit" class="btn btn-primary">문의 접수하기</button>' +
      '  </div>' +
      '</form>' +
      (savedList.length > 0
        ? '<div style="margin-top:20px; padding-top:16px; border-top:1px solid var(--border-subtle);">' +
          '<strong style="font-size:0.86rem; color:var(--navy-800);">최근 이 브라우저에서 접수된 문의 내역 (' + savedList.length + '건)</strong>' +
          '<div style="margin-top:8px; display:flex; flex-direction:column; gap:6px;">' +
          savedList.slice(-3).reverse().map(function (s) {
            return '<div style="font-size:0.82rem; background:var(--bg-paper); padding:8px 12px; border-radius:8px;">[' + escapeHtml(s.ticketId) + '] ' + escapeHtml(s.type) + ' · ' + escapeHtml(s.name) + ' (' + escapeHtml(s.date) + ')</div>';
          }).join("") +
          '</div></div>'
        : "");

    window.KGAB.app.openModal("📋 K-GAB 오픈강좌 및 기관 도입 문의", bodyHtml, false);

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
        window.KGAB.app.toast("접수 완료 [" + rec.ticketId + "] — " + rec.name + "님의 문의가 등록되었습니다.", "emerald");
      });
    }
  }

  return {
    render: render,
    openApplyModal: openApplyModal
  };
})();
