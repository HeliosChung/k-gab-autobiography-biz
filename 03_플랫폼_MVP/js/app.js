/* K-GAB Integrated Web Platform MVP — SPA Router, Accessibility & Modal/Toast Controller */
window.KGAB = window.KGAB || {};

window.KGAB.app = (function () {
  var currentView = "landing";
  var renderedViews = {};

  function navigate(viewName) {
    var valid = ["landing", "studio", "dashboard"];
    if (valid.indexOf(viewName) === -1) viewName = "landing";
    if (currentView === "studio" && viewName !== "studio" && window.KGAB.studioView && window.KGAB.studioView.stopRecording) {
      window.KGAB.studioView.stopRecording();
    }
    currentView = viewName;

    if (window.location.hash !== "#" + viewName) {
      try {
        window.history.replaceState(null, "", "#" + viewName);
      } catch (e) {
        window.location.hash = viewName;
      }
    }

    document.querySelectorAll(".nav-tab").forEach(function (tab) {
      var isMatch = tab.getAttribute("data-route") === viewName;
      tab.classList.toggle("active", isMatch);
      tab.setAttribute("aria-current", isMatch ? "page" : "false");
    });

    document.querySelectorAll(".view-panel").forEach(function (panel) {
      panel.classList.toggle("active", panel.id === "view-" + viewName);
    });

    var container = document.getElementById("view-" + viewName);
    if (container && !renderedViews[viewName]) {
      if (viewName === "landing") window.KGAB.landingView.render(container);
      else if (viewName === "studio") window.KGAB.studioView.render(container);
      else if (viewName === "dashboard") window.KGAB.dashboardView.render(container);
      renderedViews[viewName] = true;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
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

    /* Senior Large Text Accessibility Toggle */
    var largeBtn = document.getElementById("large-text-toggle");
    if (largeBtn) {
      largeBtn.addEventListener("click", function () {
        var isLarge = document.documentElement.classList.toggle("large-text");
        largeBtn.classList.toggle("btn-primary", isLarge);
        largeBtn.classList.toggle("btn-ghost", !isLarge);
        largeBtn.textContent = isLarge ? "가- 기본 글씨" : "가+ 큰 글씨";
        toast(isLarge ? "시니어 가독성 ‘큰 글씨 모드’가 켜졌습니다." : "기본 글씨 크기로 복원되었습니다.", "emerald");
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

    /* Hash Change Support */
    window.addEventListener("hashchange", function () {
      var hashRoute = (window.location.hash || "#landing").replace("#", "");
      if (hashRoute !== currentView) navigate(hashRoute);
    });

    var initial = (window.location.hash || "#landing").replace("#", "");
    navigate(initial);
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    navigate: navigate,
    openModal: openModal,
    closeModal: closeModal,
    toast: toast
  };
})();
