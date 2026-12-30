(function () {
  "use strict";
  var currentStep = 0;
  var totalSteps = 1;

  function fit() {
    var slide = document.querySelector(".slide");
    if (!slide) return;
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    slide.style.transform = "scale(" + s + ")";
  }

  function scanSteps() {
    var nodes = document.querySelectorAll("[data-step]");
    var max = 0;
    nodes.forEach(function (el) {
      var n = parseInt(el.getAttribute("data-step"), 10) || 0;
      if (n > max) max = n;
    });
    totalSteps = max + 1;
    return nodes;
  }

  function send(type, payload) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(Object.assign({ source: "mathslides-slide", type: type }, payload), "*");
    }
  }

  function applyStep() {
    var nodes = scanSteps();
    nodes.forEach(function (el) {
      var n = parseInt(el.getAttribute("data-step"), 10) || 0;
      if (n <= currentStep) el.classList.remove("is-hidden");
      else el.classList.add("is-hidden");
    });
    send("state", { step: currentStep });
  }

  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.source !== "mathslides-player") return;
    if (d.verb === "next" && currentStep < totalSteps - 1) { currentStep++; applyStep(); }
    else if (d.verb === "prev" && currentStep > 0) { currentStep--; applyStep(); }
    else if (d.verb === "reset") { currentStep = 0; applyStep(); }
    else if (d.verb === "goto") {
      currentStep = Math.max(0, Math.min(totalSteps - 1, d.step | 0));
      applyStep();
    }
  });

  window.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" || e.key === " " || e.key === "PageDown") {
      e.preventDefault();
      if (currentStep < totalSteps - 1) { currentStep++; applyStep(); }
    } else if (e.key === "ArrowRight" || e.key === "PageUp") {
      e.preventDefault();
      if (currentStep > 0) { currentStep--; applyStep(); }
    }
  });

  window.addEventListener("resize", fit);
  window.addEventListener("DOMContentLoaded", function () {
    fit();
    scanSteps();
    var p = new URLSearchParams(window.location.search);
    currentStep = p.get("step") === "all" ? totalSteps - 1 : 0;
    send("meta", { steps: totalSteps });
    applyStep();
  });
})();
