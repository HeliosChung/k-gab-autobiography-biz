/* K-GAB Integrated Web Platform MVP — SPA Router, Deep-Link Week Support, Accessibility & Modal/Toast Controller */
window.KGAB = window.KGAB || {};

window.KGAB.app = (function () {
  var currentView = "landing";
  var renderedViews = {};
  var FONT_ZOOM_STEPS = [100, 130, 165, 200, 230];
  var FONT_ZOOM_STORAGE_KEY = "kgab_font_zoom_idx_v1";
  var fontZoomIdx = 0;

  function applyFontZoom(idx, announce) {
    var clamped = Math.max(0, Math.min(FONT_ZOOM_STEPS.length - 1, Number(idx) || 0));
    fontZoomIdx = clamped;
    var pct = FONT_ZOOM_STEPS[clamped];
    var px = Math.round((16 * pct) / 100 * 10) / 10;
    document.documentElement.style.fontSize = px + "px";
    document.documentElement.setAttribute("data-font-zoom", String(pct));
    document.documentElement.classList.toggle("large-text", clamped > 0);
    document.documentElement.classList.toggle("ultra-zoom", pct >= 200);

    var levelEl = document.getElementById("font-zoom-level");
    var downBtn = document.getElementById("font-zoom-down");
    var upBtn = document.getElementById("font-zoom-up");
    var resetBtn = document.getElementById("font-zoom-reset");
    var mobileFontLabel = document.getElementById("mobile-font-label");
    if (levelEl) levelEl.textContent = pct + "%";
    if (downBtn) downBtn.disabled = clamped <= 0;
    if (upBtn) upBtn.disabled = clamped >= FONT_ZOOM_STEPS.length - 1;
    if (resetBtn) resetBtn.disabled = clamped === 0;
    if (mobileFontLabel) {
      mobileFontLabel.textContent = clamped === 0 ? "보통" : (clamped <= 2 ? "크게" : "아주 크게");
    }
    document.querySelectorAll(".drawer-zoom-btn").forEach(function (b) {
      var preset = parseInt(b.getAttribute("data-zoom-preset"), 10);
      var isMatch = (preset === 0 && clamped === 0) || (preset === 2 && (clamped === 1 || clamped === 2)) || (preset === 4 && clamped >= 3);
      b.classList.toggle("btn-primary", isMatch);
      b.classList.toggle("btn-outline", !isMatch);
    });

    try {
      window.localStorage.setItem(FONT_ZOOM_STORAGE_KEY, String(clamped));
    } catch (e) {}

    if (announce) {
      var stageName = clamped === 0 ? "보통" : (clamped <= 2 ? "크게" : "아주 크게");
      toast("🔎 글씨 크기 " + stageName + " (" + pct + "%)로 조절되었습니다.", "emerald");
    }
  }

  function cycleMobileFontZoom() {
    /* Cycles cleanly: 보통(0: 100%) -> 크게(2: 165%) -> 아주 크게(4: 230%) -> 보통(0) */
    var nextIdx = fontZoomIdx === 0 ? 2 : (fontZoomIdx <= 2 ? 4 : 0);
    applyFontZoom(nextIdx, true);
  }

  function openDrawer() {
    var drawer = document.getElementById("kgab-nav-drawer");
    var openBtn = document.getElementById("mobile-drawer-open-btn");
    if (!drawer) return;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    if (openBtn) openBtn.setAttribute("aria-expanded", "true");
  }

  function closeDrawer() {
    var drawer = document.getElementById("kgab-nav-drawer");
    var openBtn = document.getElementById("mobile-drawer-open-btn");
    if (!drawer) return;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    if (openBtn) openBtn.setAttribute("aria-expanded", "false");
  }

  function copyUrlWithFallback(urlText, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(urlText).then(function () {
        if (onDone) onDone();
      }).catch(function () {
        fallbackCopyText(urlText, onDone);
      });
      return;
    }
    fallbackCopyText(urlText, onDone);
  }

  function fallbackCopyText(text, onDone) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {}
    if (onDone) onDone();
  }

  function openExternalBrowserSafe(ua) {
    var currentUrl = window.location.href;
    /* 1단계: 카카오톡 공식 외부 브라우저 스킴 즉시 실행 */
    try {
      window.location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(currentUrl);
    } catch (e1) {}

    /* 2단계: 0.6초 후 안드로이드 크롬 인텐트 폴백 */
    setTimeout(function () {
      if (document.visibilityState !== "hidden" && /Android/i.test(ua)) {
        try {
          window.location.href = "intent://" + currentUrl.replace(/^https?:\/\//i, "") + "#Intent;scheme=https;package=com.android.chrome;end";
        } catch (e2) {}
      }
    }, 600);

    /* 3단계: 1.2초 후 iOS·기타 기기 클립보드 자동 복사 + 큰 글씨 안내 토스트 */
    setTimeout(function () {
      if (document.visibilityState !== "hidden") {
        copyUrlWithFallback(currentUrl, function () {
          toast("주소가 자동으로 복사되었습니다! 오른쪽 아래 점 세 개(⋮) → '다른 브라우저로 열기'를 누르시거나 사파리·크롬 주소창에 붙여넣기 해 주세요.", "emerald");
        });
      }
    }, 1200);
  }

  function detectKakaoInApp() {
    var ua = (typeof navigator !== "undefined" && navigator.userAgent) ? String(navigator.userAgent) : "";
    var banner = document.getElementById("kakao-inapp-banner");
    if (!banner) return false;
    var isKakao = /KAKAOTALK/i.test(ua);
    if (isKakao) {
      banner.hidden = false;
      banner.classList.add("visible");
    } else {
      banner.hidden = true;
      banner.classList.remove("visible");
    }
    var openExtBtn = document.getElementById("kakao-open-external-btn");
    if (openExtBtn) {
      openExtBtn.addEventListener("click", function () {
        openExternalBrowserSafe(ua);
      });
    }
    var closeKakao = document.getElementById("kakao-banner-close");
    if (closeKakao) {
      closeKakao.addEventListener("click", function () {
        banner.hidden = true;
        banner.classList.remove("visible");
      });
    }
    return isKakao;
  }

  function openNewAuthorTwoStepResetModal() {
    var step1Html =
      '<div style="background:#FFFBEB; border:1.5px solid #F59E0B; border-radius:12px; padding:16px; margin-bottom:16px;">' +
      '  <strong style="color:#92400E; font-size:1rem; display:block; margin-bottom:6px;">[1단계 확인] 공용 태블릿 · 새 저자님 시작 안내</strong>' +
      '  <p style="margin:0; font-size:0.9rem; color:var(--ink-900); line-height:1.6;">복지관·도서관 공용 태블릿에서 다음 저자님이 새로 시작하실 수 있도록, 이 브라우저에 저장된 <strong>이전 저자님의 초고·원고·에너지 진단·저자명</strong>을 깨끗이 비웁니다.</p>' +
      '</div>' +
      '<p style="font-size:0.86rem; color:var(--ink-500); margin-bottom:16px;">※ 이미 작성하신 원고를 보관하시려면 먼저 [📥 내보내기 (.txt)] 또는 [🖨️ 큰 글씨 인쇄]로 저장해 두세요.</p>' +
      '<div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;">' +
      '  <button type="button" class="btn btn-outline" id="reset-s1-cancel">취소 (계속 이어 쓰기)</button>' +
      '  <button type="button" class="btn btn-redpen" id="reset-s1-next">다음 (2단계 최종 확인) →</button>' +
      '</div>';

    openModal("🔄 새 저자님 시작 (1/2단계 확인)", step1Html, false);

    var c1 = document.getElementById("reset-s1-cancel");
    var n1 = document.getElementById("reset-s1-next");
    if (c1) c1.addEventListener("click", closeModal);
    if (n1) {
      n1.addEventListener("click", function () {
        var step2Html =
          '<div style="background:var(--redpen-100); border:1.5px solid var(--redpen-200); border-radius:12px; padding:16px; margin-bottom:16px;">' +
          '  <strong style="color:var(--redpen-700); font-size:1rem; display:block; margin-bottom:6px;">[2단계 최종 확인] 정말 모든 기록을 비우시겠습니까?</strong>' +
          '  <p style="margin:0; font-size:0.9rem; color:var(--ink-900); line-height:1.6;">비우기를 실행하면 이 기기에 저장된 1~10주차 초고와 저자명 정보가 즉시 삭제되며 되돌릴 수 없습니다.</p>' +
          '</div>' +
          '<label style="display:flex; align-items:flex-start; gap:10px; padding:12px; border-radius:10px; background:var(--bg-paper); border:1px solid var(--border-strong); margin-bottom:16px; cursor:pointer; font-size:0.9rem;">' +
          '  <input type="checkbox" id="reset-s2-confirm-chk" style="width:20px; height:20px; margin-top:2px; accent-color:var(--redpen-600); flex-shrink:0;">' +
          '  <span><strong>네, 이전 저자님 기록을 모두 비우고 새 저자님으로 시작하는 것에 동의합니다.</strong></span>' +
          '</label>' +
          '<div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;">' +
          '  <button type="button" class="btn btn-outline" id="reset-s2-cancel">취소</button>' +
          '  <button type="button" class="btn btn-redpen" id="reset-s2-execute" disabled>🗑️ 네, 깨끗이 비우고 새로 시작하기</button>' +
          '</div>';

        openModal("⚠️ 새 저자님 시작 (2/2단계 최종 확인)", step2Html, false);

        var chk = document.getElementById("reset-s2-confirm-chk");
        var c2 = document.getElementById("reset-s2-cancel");
        var exec = document.getElementById("reset-s2-execute");
        if (c2) c2.addEventListener("click", closeModal);
        if (chk && exec) {
          chk.addEventListener("change", function () {
            exec.disabled = !chk.checked;
          });
        }
        if (exec) {
          exec.addEventListener("click", function () {
            var keysToClear = [
              "KGAB_STUDIO_AUTOSAVE_V2",
              "kgab_applications",
              "kgab_dashboard_state_v2",
              "kgab_rubric_records_v1",
              "kgab_last_rubric_eval"
            ];
            keysToClear.forEach(function (k) {
              try { window.localStorage.removeItem(k); } catch (e) {}
            });
            closeModal();
            if (window.KGAB.studioView && window.KGAB.studioView.resetAllForNewAuthor) {
              window.KGAB.studioView.resetAllForNewAuthor();
            }
            renderedViews = {};
            navigate("studio", { week: 1 });
            toast("🔄 이전 기록을 깨끗이 비웠습니다. 새 저자님의 소중한 첫 페이지를 시작해 보세요!", "emerald");
          });
        }
      });
    }
  }

  function parseHash(rawHash) {
    var cleaned = String(rawHash || "#landing").replace(/^#/, "");
    var parts = cleaned.split("?");
    var route = parts[0] || "landing";
    var week = null;
    if (parts[1]) {
      var m = parts[1].match(/(?:^|&)week=(\d+)/);
      if (m) {
        var parsedWeek = parseInt(m[1], 10);
        if (parsedWeek >= 1 && parsedWeek <= 10) week = parsedWeek;
      }
    }
    return { route: route, week: week };
  }

  function navigate(viewName, options) {
    var opts = options && typeof options === "object" ? options : {};
    var parsed = parseHash(viewName);
    var targetView = parsed.route;
    var targetWeek = opts.week || parsed.week || null;

    var valid = ["landing", "studio", "dashboard"];
    if (valid.indexOf(targetView) === -1) targetView = "landing";

    if (currentView === "studio" && targetView !== "studio" && window.KGAB.studioView && window.KGAB.studioView.stopRecording) {
      window.KGAB.studioView.stopRecording();
    }
    currentView = targetView;

    var targetHash = "#" + targetView + (targetView === "studio" && targetWeek ? "?week=" + targetWeek : "");
    if (window.location.hash !== targetHash) {
      try {
        window.history.replaceState(null, "", targetHash);
      } catch (e) {
        window.location.hash = targetHash;
      }
    }

    document.querySelectorAll(".nav-tab, .drawer-nav-btn").forEach(function (tab) {
      var routeAttr = tab.getAttribute("data-route") || tab.getAttribute("data-drawer-route");
      var isMatch = routeAttr === targetView;
      tab.classList.toggle("active", isMatch);
      tab.setAttribute("aria-current", isMatch ? "page" : "false");
    });

    document.querySelectorAll(".view-panel").forEach(function (panel) {
      panel.classList.toggle("active", panel.id === "view-" + targetView);
    });

    var container = document.getElementById("view-" + targetView);
    if (container && !renderedViews[targetView]) {
      if (targetView === "landing") window.KGAB.landingView.render(container);
      else if (targetView === "studio") window.KGAB.studioView.render(container);
      else if (targetView === "dashboard") window.KGAB.dashboardView.render(container);
      renderedViews[targetView] = true;
    }

    if (targetView === "studio" && targetWeek && window.KGAB.studioView && window.KGAB.studioView.selectWeek) {
      window.KGAB.studioView.selectWeek(targetWeek);
    }

    try {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  function openModal(title, bodyHtml, isWide) {
    var backdrop = document.getElementById("global-modal");
    var box = document.getElementById("global-modal-box");
    var titleEl = document.getElementById("global-modal-title");
    var bodyEl = document.getElementById("global-modal-body");
    if (!backdrop || !box || !titleEl || !bodyEl) return;

    box.classList.toggle("modal-wide", Boolean(isWide));
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    var backdrop = document.getElementById("global-modal");
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
  }

  function toast(message, variant) {
    var host = document.getElementById("toast-container");
    if (!host) return;
    var el = document.createElement("div");
    el.className = "toast" + (variant ? " toast-" + variant : "");
    el.textContent = message;
    host.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.25s ease";
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 260);
    }, 3600);
  }

  function init() {
    /* Nav Tabs */
    document.querySelectorAll(".nav-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        navigate(tab.getAttribute("data-route"));
      });
    });

    /* Brand Home Click */
    var brandBtn = document.getElementById("brand-home-btn");
    if (brandBtn) {
      brandBtn.addEventListener("click", function () {
        navigate("landing");
      });
    }

    /* Header Apply Button */
    var headerApply = document.getElementById("header-apply-btn");
    if (headerApply) {
      headerApply.addEventListener("click", function () {
        window.KGAB.landingView.openApplyModal();
      });
    }

    /* Shared-Tablet 2-Step New Author Reset Button */
    var newAuthorBtn = document.getElementById("new-author-reset-btn");
    if (newAuthorBtn) {
      newAuthorBtn.addEventListener("click", openNewAuthorTwoStepResetModal);
    }

    /* Mobile Drawer Open / Close & Drawer Controls */
    var drawerOpenBtn = document.getElementById("mobile-drawer-open-btn");
    var drawerCloseBtn = document.getElementById("mobile-drawer-close-btn");
    var drawerBackdrop = document.getElementById("kgab-nav-drawer");
    if (drawerOpenBtn) drawerOpenBtn.addEventListener("click", openDrawer);
    if (drawerCloseBtn) drawerCloseBtn.addEventListener("click", closeDrawer);
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener("click", function (e) {
        if (e.target === drawerBackdrop) closeDrawer();
      });
    }

    document.querySelectorAll("[data-drawer-route]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var r = btn.getAttribute("data-drawer-route");
        closeDrawer();
        navigate(r);
      });
    });

    document.querySelectorAll("[data-zoom-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-zoom-preset"), 10);
        applyFontZoom(idx, true);
      });
    });

    var mobileFontBtn = document.getElementById("mobile-font-cycle-btn");
    if (mobileFontBtn) {
      mobileFontBtn.addEventListener("click", cycleMobileFontZoom);
    }

    var drawerNewAuthor = document.getElementById("drawer-new-author-btn");
    if (drawerNewAuthor) {
      drawerNewAuthor.addEventListener("click", function () {
        closeDrawer();
        openNewAuthorTwoStepResetModal();
      });
    }

    var drawerApply = document.getElementById("drawer-apply-btn");
    if (drawerApply) {
      drawerApply.addEventListener("click", function () {
        closeDrawer();
        if (window.KGAB.landingView && window.KGAB.landingView.openApplyModal) {
          window.KGAB.landingView.openApplyModal();
        }
      });
    }

    var drawerTextbookLink = document.getElementById("drawer-textbook-current-link");
    if (drawerTextbookLink) {
      drawerTextbookLink.addEventListener("click", function (e) {
        e.preventDefault();
        closeDrawer();
      });
    }

    var drawerDemoFill = document.getElementById("drawer-demo-fill-btn");
    if (drawerDemoFill) {
      drawerDemoFill.addEventListener("click", function () {
        closeDrawer();
        navigate("studio", { week: 1 });
        if (window.KGAB.studioView && window.KGAB.studioView.runInstructorDemoFill) {
          window.KGAB.studioView.runInstructorDemoFill();
        }
      });
    }

    var drawerDemoDash = document.getElementById("drawer-demo-dash-btn");
    if (drawerDemoDash) {
      drawerDemoDash.addEventListener("click", function () {
        closeDrawer();
        navigate("dashboard");
      });
    }

    /* KakaoTalk In-App Browser Auto Detection */
    detectKakaoInApp();

    /* Senior 5-Step Continuous Font Zoom Controller (100% -> 130% -> 165% -> 200% -> 230%) */
    var savedZoom = 0;
    try {
      var rawZoom = window.localStorage.getItem(FONT_ZOOM_STORAGE_KEY);
      if (rawZoom !== null) savedZoom = parseInt(rawZoom, 10) || 0;
    } catch (e) {}
    applyFontZoom(savedZoom, false);

    var zoomUpBtn = document.getElementById("font-zoom-up");
    var zoomDownBtn = document.getElementById("font-zoom-down");
    var zoomResetBtn = document.getElementById("font-zoom-reset");
    if (zoomUpBtn) {
      zoomUpBtn.addEventListener("click", function () {
        if (fontZoomIdx < FONT_ZOOM_STEPS.length - 1) {
          applyFontZoom(fontZoomIdx + 1, true);
        }
      });
    }
    if (zoomDownBtn) {
      zoomDownBtn.addEventListener("click", function () {
        if (fontZoomIdx > 0) {
          applyFontZoom(fontZoomIdx - 1, true);
        }
      });
    }
    if (zoomResetBtn) {
      zoomResetBtn.addEventListener("click", function () {
        applyFontZoom(0, true);
      });
    }

    /* Modal Dismiss */
    var closeBtn = document.getElementById("global-modal-close");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    var backdrop = document.getElementById("global-modal");
    if (backdrop) {
      backdrop.addEventListener("click", function (e) {
        if (e.target === backdrop) closeModal();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeModal();
        closeDrawer();
      }
    });

    /* Hash Change Support (supports #studio and #studio?week=N) */
    window.addEventListener("hashchange", function () {
      var parsed = parseHash(window.location.hash);
      if (parsed.route !== currentView || (parsed.route === "studio" && parsed.week)) {
        navigate(parsed.route, { week: parsed.week });
      }
    });

    var initial = parseHash(window.location.hash);
    navigate(initial.route, { week: initial.week });
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    navigate: navigate,
    openModal: openModal,
    closeModal: closeModal,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    cycleMobileFontZoom: cycleMobileFontZoom,
    toast: toast,
    applyFontZoom: applyFontZoom,
    detectKakaoInApp: detectKakaoInApp,
    openNewAuthorTwoStepResetModal: openNewAuthorTwoStepResetModal,
    FONT_ZOOM_STEPS: FONT_ZOOM_STEPS
  };
})();
