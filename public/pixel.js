(function () {
  var TENANT_ID = null;
  var API_URL = "/api/pixel";

  function send(eventType, data) {
    if (!TENANT_ID || !eventType) return;

    var payload = {
      tenant_id: TENANT_ID,
      event_type: eventType,
      url: window.location.href,
      referrer: document.referrer || null,
      user_agent: navigator.userAgent,
      metadata: data || {},
    };

    try {
      var body = JSON.stringify(payload);

      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: "application/json" });
        navigator.sendBeacon(API_URL, blob);
      } else {
        fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: true,
        }).catch(function () {});
      }
    } catch (e) {
      // Silencioso para não quebrar a loja
    }
  }

  // API global minimalista
  window.op = function (command, arg1, arg2) {
    if (command === "init") {
      TENANT_ID = arg1;
      return;
    }

    if (command === "track") {
      send(arg1, arg2 || {});
      return;
    }
  };

  // Auto page view e checkout_view
  if (document.readyState === "complete" || document.readyState === "interactive") {
    autoTrack();
  } else {
    document.addEventListener("DOMContentLoaded", autoTrack);
  }

  function autoTrack() {
    send("page_view");

    if (window.location.pathname.toLowerCase().includes("checkout")) {
      send("checkout_view");
    }
  }
})();

