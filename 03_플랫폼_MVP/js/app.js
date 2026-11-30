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
    if (levelEl) levelEl.textContent = pct + "%";
    if (downBtn) downBtn.disabled = clamped <= 0;
    if (upBtn) upBtn.disabled = clamped >= FONT_ZOOM_STEPS.length - 1;
    if (resetBtn) resetBtn.disabled = clamped === 0;

    try {
      window.localStorage.setItem(FONT_ZOOM_STORAGE_KEY, String(clamped));
    } catch (e) {}

    if (announce) {
      toast("🔎 글씨 크기 " + pct + "% (" + (clamped + 1) + "/" + FONT_ZOOM_STEPS.length + "단계)로 조절되었습니다.", "emerald");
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

    document.querySelectorAll(".nav-tab").forEach(function (tab) {
      var isMatch = tab.getAttribute("data-route") === targetView;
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
      if (e.key === "Escape") closeModal();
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
    toast: toast,
    applyFontZoom: applyFontZoom,
    FONT_ZOOM_STEPS: FONT_ZOOM_STEPS
  };
})();
