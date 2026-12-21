/* 경조사 수첩 – 로그인, 첫 데이터 올리기, Firebase 연결.
   수첩 화면(app.js)은 원래 Claude 저장소용으로 만들어져 있어서,
   여기서 같은 모양의 저장소(window.claude.use("db"))를 Firebase로 만들어 넘겨줍니다. */
(function () {
  "use strict";
  var gate = document.getElementById("gate");
  var who = document.getElementById("who");
  var COLS = ["inc", "out", "trash"];
  var KEY = { inc: "id", out: "id", trash: "tid" };

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function screen(title, msg, body) {
    gate.hidden = false;
    gate.replaceChildren(
      el("p", { class: "text-3xl", text: "💌" }),
      el("h1", { class: "mt-2 text-xl font-bold", text: title || "뿡빵이네 경조사 수첩" }),
      msg ? el("p", { class: "mt-2 text-sm text-mute", text: msg }) : null
    );
    (body || []).forEach(function (c) { if (c) gate.appendChild(c); });
  }

  var cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey || String(cfg.apiKey).indexOf("여기에") === 0) {
    screen(null, "아직 Firebase 설정이 들어가지 않았어요. firebase-config.js 파일을 채워 주세요.");
    return;
  }

  firebase.initializeApp(cfg);
  var auth = firebase.auth();
  var fs = firebase.firestore();
  try {
    fs.enablePersistence({ synchronizeTabs: true }).catch(function () {});
  } catch (e) {}

  function errText(e) {
    var c = e && e.code || "";
    if (c === "auth/invalid-email") return "이메일 주소 형식이 맞지 않아요.";
    if (c === "auth/user-disabled") return "사용이 중지된 계정이에요.";
    if (c === "auth/too-many-requests") return "여러 번 틀려서 잠시 막혔어요. 조금 뒤에 다시 해 주세요.";
    if (c === "auth/network-request-failed") return "인터넷 연결을 확인해 주세요.";
    if (c === "auth/configuration-not-found" || c === "auth/operation-not-allowed" || (e && String(e.message).indexOf("CONFIGURATION_NOT_FOUND") >= 0))
      return "Firebase 로그인 설정이 아직 안 돼 있어요. Firebase 콘솔 > Authentication에서 이메일/비밀번호를 켜 주세요.";
    if (c.indexOf("auth/") === 0) return "이메일 또는 비밀번호가 맞지 않아요.";
    return "문제가 생겼어요. 다시 해 주세요.";
  }

  function showLogin() {
    who.hidden = true;
    var email = el("input", { class: "inp", type: "email", id: "email", autocomplete: "username", inputmode: "email", required: "" });
    var pw = el("input", { class: "inp", type: "password", id: "pw", autocomplete: "current-password", required: "" });
    var err = el("p", { class: "err", role: "alert" });
    var btn = el("button", { class: "btn-primary", type: "submit", text: "로그인" });
    var form = el("form", {
      onsubmit: function (ev) {
        ev.preventDefault();
        err.textContent = ""; btn.disabled = true; btn.textContent = "로그인 중…";
        auth.signInWithEmailAndPassword(email.value.trim(), pw.value).catch(function (e) {
          err.textContent = errText(e); btn.disabled = false; btn.textContent = "로그인";
        });
      }
    }, [
      el("label", { for: "email", text: "이메일" }), email,
      el("label", { for: "pw", text: "비밀번호" }), pw,
      err, btn,
      el("button", {
        class: "linkish", type: "button", text: "비밀번호를 잊었어요",
        onclick: function () {
          var v = email.value.trim();
          if (!v) { err.textContent = "위에 이메일을 먼저 적어 주세요."; return; }
          auth.sendPasswordResetEmail(v).then(function () {
            err.className = "ok"; err.textContent = "비밀번호를 바꾸는 메일을 보냈어요. 메일함을 확인해 주세요.";
          }).catch(function (e) { err.className = "err"; err.textContent = errText(e); });
        }
      })
    ]);
    screen(null, "우리 부부만 쓰는 수첩이에요. 한 번 로그인하면 이 폰에서는 계속 로그인돼 있어요.", [form]);
  }

  function logoutBtn() {
    return el("button", { class: "btn-line", type: "button", text: "로그아웃", onclick: function () { auth.signOut().then(function () { location.reload(); }); } });
  }

  // ---------- 첫 데이터 올리기 ----------
  function showImport() {
    var err = el("p", { class: "err", role: "alert" });
    var status = el("p", { class: "text-sm text-mute", role: "status" });
    var input = el("input", { type: "file", accept: ".json,application/json", class: "sr-only", id: "file" });
    var pick = el("label", { for: "file", class: "btn-primary", text: "백업 파일(.json) 고르기", style: "cursor:pointer" });
    var empty = el("button", { class: "linkish", type: "button", text: "빈 수첩으로 시작하기", onclick: function () { loadApp(); } });
    input.addEventListener("change", function () {
      var f = input.files && input.files[0];
      if (!f) return;
      err.textContent = "";
      f.text().then(function (txt) {
        var d;
        try { d = JSON.parse(txt); } catch (e) { throw new Error("JSON 파일이 아니에요."); }
        if (!d || !Array.isArray(d.inc) || !Array.isArray(d.out)) throw new Error("경조사 수첩 백업 파일이 아니에요.");
        d.trash = Array.isArray(d.trash) ? d.trash : [];
        pick.hidden = true; empty.hidden = true;
        return upload(d, function (done, total) { status.textContent = "올리는 중 " + done + " / " + total; });
      }).then(function (n) {
        if (n == null) return;
        status.textContent = n + "건을 올렸어요.";
        loadApp();
      }).catch(function (e) {
        pick.hidden = false; empty.hidden = false;
        err.textContent = (e && e.message && e.message.indexOf("파일") >= 0) ? e.message : "올리지 못했어요. 인터넷 연결과 계정 권한을 확인해 주세요.";
      });
    });
    screen("처음 한 번만 데이터를 올려요",
      "수첩이 비어 있어요. 원래 쓰던 수첩의 백업 파일을 고르면 내용이 모두 옮겨져요. 한 사람만 한 번 하면 돼요.",
      [el("div", { class: "box" }, [input, pick, el("div", { style: "height:.5rem" }), status, err, empty]),
       el("div", { style: "margin-top:1rem" }, [logoutBtn()])]);
  }

  function upload(d, progress) {
    var items = [];
    COLS.forEach(function (c) {
      d[c].forEach(function (row) {
        var id = row && row[KEY[c]];
        if (id == null || id === "") return;
        items.push({ path: c + "/" + String(id).replace(/\//g, "_"), body: JSON.parse(JSON.stringify(row)) });
      });
    });
    var total = items.length, done = 0, chain = Promise.resolve();
    for (var i = 0; i < items.length; i += 400) {
      (function (part) {
        chain = chain.then(function () {
          var b = fs.batch();
          part.forEach(function (it) { b.set(fs.doc(it.path), it.body); });
          return b.commit().then(function () { done += part.length; progress(done, total); });
        });
      })(items.slice(i, i + 400));
    }
    return chain.then(function () { return total; });
  }

  // ---------- 수첩 화면에 넘겨줄 저장소 ----------
  function mapErr(e) {
    var code = e && e.code;
    if (code === "permission-denied" || code === "unauthenticated") code = "revoked";
    return { code: code, message: e && e.message };
  }
  var db = Object.freeze({
    doc: function (path) {
      var r = fs.doc(path);
      return {
        get: function () { return r.get().then(function (s) { return s.exists ? s.data() : null; }); },
        set: function (v) { return r.set(v).catch(function (e) { throw mapErr(e); }); },
        delete: function () { return r.delete().catch(function (e) { throw mapErr(e); }); }
      };
    },
    collection: function (name) {
      function q(ref) {
        return {
          limit: function (n) { return q(ref.limit(n)); },
          onSnapshot: function (next, error) {
            return ref.onSnapshot({ includeMetadataChanges: true }, function (snap) {
              next({ docs: snap.docs, metadata: { fromCache: snap.metadata.fromCache } });
            }, function (e) { if (error) error(mapErr(e)); });
          }
        };
      }
      return q(fs.collection(name));
    }
  });

  var appLoaded = false;
  function loadApp() {
    if (appLoaded) return;
    appLoaded = true;
    window.claude = Object.freeze({ use: function (name) { return Promise.resolve(name === "db" ? db : null); } });
    gate.hidden = true;
    var u = auth.currentUser;
    who.replaceChildren(el("span", { text: (u && u.email ? u.email : "") + " 로그인됨" }), logoutBtn());
    who.hidden = false;
    var s = document.createElement("script");
    s.src = "app.js";
    document.body.appendChild(s);
  }

  function start() {
    screen(null, "불러오는 중이에요…");
    fs.collection("inc").limit(1).get().then(function (snap) {
      if (snap.empty) {
        return fs.collection("out").limit(1).get().then(function (s2) { s2.empty ? showImport() : loadApp(); });
      }
      loadApp();
    }).catch(function (e) {
      var c = e && e.code;
      if (c === "permission-denied") {
        screen("이 계정은 수첩을 쓸 수 없어요", "Firebase 규칙에 이 이메일이 들어 있는지 확인해 주세요.", [el("div", { style: "margin-top:1rem" }, [logoutBtn()])]);
      } else {
        loadApp(); // 인터넷이 없으면 폰에 저장된 내용으로 열고, 연결되면 자동으로 맞춰요
      }
    });
  }

  var first = true;
  auth.onAuthStateChanged(function (u) {
    if (u) { if (first || !appLoaded) start(); }
    else if (appLoaded) location.reload();
    else showLogin();
    first = false;
  });
})();
