
/* ============================================================
   TITAN‑OS — FULL JAVASCRIPT ENGINE
   ============================================================ */

console.log("TITAN‑OS Engine Loaded");

// ============================================================
// AUTH + LOCK CONFIG
// ============================================================

const defaultUsers = [
  {
    name: "Rishaan",
    passwordHash:
      "996a229fe245b879e43987e024527a4c3b8c7f671879b907dabc5b238c8e82ba",
    locked: false
  },

  {
    name: "Admin",
    passwordHash:
      "2f87b1d720a993527afc301b5932c0b991c46912eebc20649cc3133ca348ac1e",
    locked: false
  }
];

let allowedUsers = [...defaultUsers];

// ============================================================
// SECURE PASSWORD HASHING
// ============================================================

async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);

  const hashBuffer =
    await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

// ============================================================
// LOAD ACCOUNTS
// ============================================================

function loadAccountsFromStorage() {

  const stored = localStorage.getItem("titanUsers");

  if (stored) {

    try {

      const customUsers = JSON.parse(stored);

      allowedUsers = [
        ...defaultUsers,
        ...customUsers
      ];

    } catch (e) {

      console.log("Failed to load custom accounts");
    }
  }
}

function saveAccountsToStorage() {

  const customUsers = allowedUsers.filter(u => {

    return !defaultUsers.find(
      du => du.name === u.name
    );

  });

  localStorage.setItem(
    "titanUsers",
    JSON.stringify(customUsers)
  );
}

async function migrateOldAccounts() {

  let changed = false;

  for (const user of allowedUsers) {

    if (user.password) {

      user.passwordHash =
        await hashPassword(user.password);

      delete user.password;

      changed = true;
    }
  }

  if (changed) {
    saveAccountsToStorage();
  }
}

(async () => {
  loadAccountsFromStorage();
  await migrateOldAccounts();
})();

// ============================================================
// SYSTEM STATE
// ============================================================

let currentUser = null;
let isLocked = true;
let inactivityTimeout = null;

const INACTIVITY_LIMIT = 2 * 60 * 1000;

// ============================================================
// DOM REFERENCES
// ============================================================

const bootScreen = document.getElementById("boot-screen");
const shutdownScreen = document.getElementById("shutdown-screen");
const powerBtn = document.getElementById("power-btn");

const loginScreen = document.getElementById("login-screen");
const loginTitle = document.getElementById("login-title");
const loginName = document.getElementById("login-name");
const loginInput = document.getElementById("login-input");

const registerScreen = document.getElementById("register-screen");
const registerName = document.getElementById("register-name");
const registerPassword = document.getElementById("register-password");
const registerConfirm = document.getElementById("register-confirm");
const registerError = document.getElementById("register-error");

const desktop = document.getElementById("desktop");
const userLabel = document.getElementById("user");

// ============================================================
// BOOT SEQUENCE
// ============================================================

setTimeout(() => {

  bootScreen.classList.add("hidden");
  showLogin("Welcome");

}, 4000);

// ============================================================
// LOGIN SYSTEM
// ============================================================

function showLogin(titleText) {

  loginTitle.textContent = titleText;

  loginName.value = "";
  loginInput.value = "";

  loginScreen.classList.remove("hidden");

  desktop.classList.add("hidden");
  shutdownScreen.classList.add("hidden");

  isLocked = true;
}

async function checkPassword() {

  const name = loginName.value.trim();
  const pass = loginInput.value.trim();

  if (name.toLowerCase() === "guest") {

    currentUser = {
      name: "Guest"
    };

    unlockDesktop();
    return;
  }

  const hashedPass =
    await hashPassword(pass);

  const match = allowedUsers.find(u =>
    u.name.toLowerCase() === name.toLowerCase() &&
    u.passwordHash === hashedPass
  );

  if (match) {

    currentUser = match;
    unlockDesktop();

  } else {

    notify(
      "Login Failed",
      "Incorrect name or password"
    );
  }
}

// ============================================================
// LOGIN EVENTS
// ============================================================

document.getElementById("login-btn").onclick = checkPassword;

loginInput.addEventListener("keydown", e => {

  if (e.key === "Enter") {
    checkPassword();
  }

});

loginName.addEventListener("keydown", e => {

  if (e.key === "Enter") {

    if (
      loginName.value.trim().toLowerCase() === "guest"
    ) {
      checkPassword();
    } else {
      loginInput.focus();
    }

  }

});

// ============================================================
// GUEST PASSWORD HIDE
// ============================================================

loginName.addEventListener("input", () => {

  const name = loginName.value.trim().toLowerCase();

  let hint = document.getElementById("guest-hint");

  if (!hint) {

    hint = document.createElement("div");

    hint.id = "guest-hint";
    hint.className = "guest-hint hidden";

    hint.textContent =
      "Guest account detected — password not required";

    loginInput.parentElement.insertBefore(
      hint,
      loginInput.nextSibling
    );
  }

  if (name === "guest") {

    loginInput.classList.add("hidden-input");
    hint.classList.remove("hidden");

  } else {

    loginInput.classList.remove("hidden-input");
    hint.classList.add("hidden");
  }

});

// ============================================================
// REGISTRATION SYSTEM
// ============================================================

function showRegister() {

  loginScreen.classList.add("hidden");
  registerScreen.classList.remove("hidden");

  registerName.value = "";
  registerPassword.value = "";
  registerConfirm.value = "";

  registerError.style.display = "none";
  registerError.textContent = "";

  registerName.focus();
}

function showLoginFromRegister() {

  registerScreen.classList.add("hidden");
  loginScreen.classList.remove("hidden");

  loginName.value = "";
  loginInput.value = "";

  loginName.focus();
}

async function registerAccount() {

  const name = registerName.value.trim();
  const pass = registerPassword.value.trim();
  const confirm = registerConfirm.value.trim();

  // Validation
  if (!name || !pass || !confirm) {

    registerError.textContent =
      "All fields are required";

    registerError.style.display = "block";

    return;
  }

  if (name.length < 3) {

    registerError.textContent =
      "Username must be at least 3 characters";

    registerError.style.display = "block";

    return;
  }

  if (pass.length < 6) {

    registerError.textContent =
      "Password must be at least 6 characters";

    registerError.style.display = "block";

    return;
  }

  if (pass !== confirm) {

    registerError.textContent =
      "Passwords do not match";

    registerError.style.display = "block";

    return;
  }

  // Only letters and spaces allowed
  if (!/^[A-Za-z ]+$/.test(name)) {

    registerError.textContent =
      "Username can only contain letters and spaces";

    registerError.style.display = "block";

    return;
  }

  if (
    allowedUsers.find(
      u => u.name.toLowerCase() === name.toLowerCase()
    )
  ) {

    registerError.textContent =
      "Username already exists";

    registerError.style.display = "block";

    return;
  }

const passwordHash =
  await hashPassword(pass);

allowedUsers.push({
  name,
  passwordHash
});

  saveAccountsToStorage();

  notify(
    "Account Created",
    `Welcome ${name}! You can now login.`
  );

  showLoginFromRegister();
}

document.getElementById("register-btn").onclick = registerAccount;
document.getElementById("register-toggle-btn").onclick = showRegister;
document.getElementById("register-back-btn").onclick = showLoginFromRegister;

registerPassword.addEventListener("keydown", e => {

  if (e.key === "Enter") {
    registerAccount();
  }

});

registerConfirm.addEventListener("keydown", e => {

  if (e.key === "Enter") {
    registerAccount();
  }

});

registerName.addEventListener("keydown", e => {

  if (e.key === "Enter") {
    registerPassword.focus();
  }

});

// ============================================================
// DESKTOP UNLOCK
// ============================================================

function unlockDesktop() {

  loginScreen.classList.add("hidden");
  desktop.classList.remove("hidden");

  isLocked = false;

  userLabel.textContent = currentUser.name;

  notify(
    "Welcome",
    `Logged in as ${currentUser.name}`
  );

  resetInactivityTimer();
}

// ============================================================
// AUTO LOCK
// ============================================================

function autoLock() {

  if (isLocked) return;

  notify(
    "Session Locked",
    "Enter password to continue"
  );

  showLogin("Locked");
}

function resetInactivityTimer() {

  clearTimeout(inactivityTimeout);

  inactivityTimeout = setTimeout(
    autoLock,
    INACTIVITY_LIMIT
  );
}

["mousemove", "keydown", "click"].forEach(evt => {

  document.addEventListener(evt, () => {

    if (!isLocked) {
      resetInactivityTimer();
    }

  });

});

// ============================================================
// SHUTDOWN SYSTEM
// ============================================================

function shutdownSystem() {

  desktop.classList.add("fade-out");

  setTimeout(() => {

    desktop.classList.add("hidden");

    shutdownScreen.classList.remove("hidden");

    desktop.classList.remove("fade-out");

  }, 1500);
}

powerBtn.onclick = () => {

  shutdownScreen.classList.add("hidden");

  bootScreen.classList.remove("hidden");

  setTimeout(() => {

    bootScreen.classList.add("hidden");

    showLogin("Welcome");

  }, 4000);
};

// ============================================================
// ACCOUNT MANAGEMENT
// ============================================================

function deleteCurrentAccount() {

  if (!currentUser) return;

  if (
    currentUser.name === "Rishaan" ||
    currentUser.name === "Admin" ||
    currentUser.name === "Guest"
  ) {

    notify(
      "Protected Account",
      "System accounts cannot be deleted"
    );

    return;
  }

  allowedUsers = allowedUsers.filter(
    u => u.name !== currentUser.name
  );

  saveAccountsToStorage();

  notify(
    "Account Deleted",
    `${currentUser.name} was removed`
  );

  currentUser = null;

  showLogin("Welcome");
}

function logOut() {

  currentUser = null;

  showLogin("Welcome");
}

// ============================================================
// WINDOW MANAGER
// ============================================================

let zIndexCounter = 10;
let windowCounter = 0;

const windowsContainer = document.getElementById("windows");
const taskbarApps = document.getElementById("taskbar-apps");

function createWindow(appName, contentHTML) {

  windowCounter++;

  const win = document.createElement("div");

  win.className = "window";

  win.style.left = 100 + windowCounter * 20 + "px";
  win.style.top = 80 + windowCounter * 20 + "px";
  win.style.zIndex = zIndexCounter++;

  win.dataset.app = appName;

  win.innerHTML = `
    <div class="window-header">
      <span>${appName}</span>

      <div class="controls">
        <div class="btn min"></div>
        <div class="btn max"></div>
        <div class="btn close"></div>
      </div>
    </div>

    <div class="window-content">
      ${contentHTML}
    </div>

    <div class="window-resize"></div>
  `;

  windowsContainer.appendChild(win);

  registerWindowEvents(win);
  addTaskbarButton(appName, win);

  return win;
}

function registerWindowEvents(win) {

  const header = win.querySelector(".window-header");
  const resize = win.querySelector(".window-resize");

  const closeBtn = win.querySelector(".btn.close");
  const minBtn = win.querySelector(".btn.min");
  const maxBtn = win.querySelector(".btn.max");

  win.addEventListener("mousedown", () => {
    win.style.zIndex = zIndexCounter++;
  });

  let drag = false;
  let offsetX;
  let offsetY;

  header.addEventListener("mousedown", e => {

    drag = true;

    offsetX = e.clientX - win.offsetLeft;
    offsetY = e.clientY - win.offsetTop;

    header.style.cursor = "grabbing";
  });

  document.addEventListener("mousemove", e => {

    if (drag) {

      win.style.left = e.clientX - offsetX + "px";
      win.style.top = e.clientY - offsetY + "px";
    }

  });

  document.addEventListener("mouseup", () => {

    drag = false;

    header.style.cursor = "grab";
  });

  let resizing = false;

  resize.addEventListener("mousedown", () => {
    resizing = true;
  });

  document.addEventListener("mousemove", e => {

    if (resizing) {

      win.style.width =
        e.clientX - win.offsetLeft + "px";

      win.style.height =
        e.clientY - win.offsetTop + "px";
    }

  });

  document.addEventListener("mouseup", () => {
    resizing = false;
  });

  closeBtn.onclick = () => {

    win.remove();

    removeTaskbarButton(win.dataset.app);
  };

  minBtn.onclick = () => {
    win.style.display = "none";
  };

  maxBtn.onclick = () => {

    win.style.left = "0px";
    win.style.top = "0px";

    win.style.width = "100%";
    win.style.height = "calc(100% - 42px)";
  };
}

// ============================================================
// TASKBAR
// ============================================================

function addTaskbarButton(appName, win) {

  const btn = document.createElement("div");

  btn.className = "taskbar-app";

  btn.textContent = appName;

  btn.dataset.app = appName;

  btn.onclick = () => {

    if (win.style.display === "none") {
      win.style.display = "flex";
    }

    win.style.zIndex = zIndexCounter++;
  };

  taskbarApps.appendChild(btn);
}

function removeTaskbarButton(appName) {

  const btn = taskbarApps.querySelector(
    `[data-app="${appName}"]`
  );

  if (btn) {
    btn.remove();
  }
}

// ============================================================
// START MENU
// ============================================================

const startBtn = document.getElementById("start-btn");
const startMenu = document.getElementById("start-menu");

startBtn.onclick = () => {
  startMenu.classList.toggle("hidden");
};

document.addEventListener("click", e => {

  if (
    !startMenu.contains(e.target) &&
    e.target !== startBtn
  ) {
    startMenu.classList.add("hidden");
  }
});

startMenu.querySelectorAll("li").forEach(item => {

  const app = item.dataset.app;
  const action = item.dataset.action;

  if (app) {

    item.onclick = () => launchApp(app);
  }

  if (action === "delete-account") {
    item.onclick = deleteCurrentAccount;
  }

  if (action === "logout") {
    item.onclick = logOut;
  }

  if (action === "shutdown") {
    item.onclick = shutdownSystem;
  }

});

// ============================================================
// NOTIFICATIONS
// ============================================================

const notifications = document.getElementById("notifications");

function notify(title, message) {

  const n = document.createElement("div");

  n.className = "notification";

  n.innerHTML = `
    <strong>${title}</strong><br>${message}
  `;

  notifications.appendChild(n);

  document
    .getElementById("bell")
    .classList.add("new");

  setTimeout(() => {
    n.remove();
  }, 4000);
}

document.getElementById("bell").onclick = () => {

  document
    .getElementById("bell")
    .classList.remove("new");
};

// ============================================================
// CLOCK + DATE
// ============================================================

const clock = document.getElementById("clock");

function updateClock() {
  clock.textContent = new Date().toLocaleTimeString();
}

setInterval(updateClock, 1000);
updateClock();

function updateDate() {

  const d = new Date();

  document.getElementById("date").textContent =
    d.toLocaleDateString("en-NZ", {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
}

setInterval(updateDate, 60000);
updateDate();

// ============================================================
// WIFI INDICATOR
// ============================================================

function updateWiFi() {

  const wifi = document.getElementById("wifi");

  const online = navigator.onLine;

  if (!online) {

    wifi.textContent = "❌";

    return;
  }

  const strength =
    Math.floor(Math.random() * 4) + 1;

  wifi.textContent = [
    "·",
    "▂",
    "▂▄",
    "▂▄▆",
    "▂▄▆█"
  ][strength];
}

setInterval(updateWiFi, 2000);
updateWiFi();

// ============================================================
// BATTERY INDICATOR
// ============================================================

if (navigator.getBattery) {

  navigator.getBattery().then(battery => {

    function updateBattery() {

      const pct = Math.floor(battery.level * 100);

      const icon =
        pct > 75 ? "🔋" :
        pct > 50 ? "🔋" :
        pct > 25 ? "🪫" : "❗";

      document.getElementById("battery").textContent =
        icon + " " + pct + "%";
    }

    updateBattery();

    battery.addEventListener(
      "levelchange",
      updateBattery
    );

  });

} else {

  document.getElementById("battery").textContent = "🔋";
}

// ============================================================
// APPS
// ============================================================

function openTerminal() {

  const win = createWindow("Terminal", `

    <div
      id="terminal-output"
      style="height:calc(100% - 30px);overflow-y:auto;"
    ></div>

    <input
      id="terminal-input"
      placeholder="Enter command"
      style="width:100%;padding:4px;margin-top:4px;"
    >

  `);

  const output = win.querySelector("#terminal-output");
  const input = win.querySelector("#terminal-input");

  function print(text) {

    const line = document.createElement("div");

    line.textContent = text;

    output.appendChild(line);

    output.scrollTop = output.scrollHeight;
  }

  print("TITAN‑OS Terminal v1.0");
  print("Type 'help' for commands");

  input.addEventListener("keydown", e => {

    if (e.key === "Enter") {

      const cmd = input.value.trim();

      print("> " + cmd);

      if (cmd === "help") {

        print("Commands: help, clear, echo, time, alert");

      } else if (cmd === "clear") {

        output.innerHTML = "";

      } else if (cmd.startsWith("echo ")) {

        print(cmd.slice(5));

      } else if (cmd === "time") {

        print(new Date().toString());

      } else if (cmd === "alert") {

        notify(
          "Terminal Alert",
          "Triggered from terminal"
        );

      } else {

        print("Unknown command");
      }

      input.value = "";
    }

  });
}

function openExplorer() {

  createWindow("File Explorer", `

    <h3>Documents</h3>

    <ul>
      <li>project.txt</li>
      <li>notes.md</li>
      <li>image.png</li>
      <li>system.log</li>
    </ul>

  `);
}

function openMonitor() {

  const win = createWindow("System Monitor", `
    <canvas id="cpuGraph" width="450" height="200"></canvas>
  `);

  const canvas = win.querySelector("#cpuGraph");
  const ctx = canvas.getContext("2d");

  let data = [];

  setInterval(() => {

    const value = Math.random() * 100;

    data.push(value);

    if (data.length > 50) {
      data.shift();
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#00eaff";
    ctx.lineWidth = 2;

    ctx.beginPath();

    data.forEach((v, i) => {

      const x = (i / 50) * canvas.width;
      const y = canvas.height - (v / 100) * canvas.height;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }

    });

    ctx.stroke();

  }, 300);
}

function openBrowser() {
  const win = createWindow("Browser", `
    <div style="display:flex; gap:8px; margin-bottom:10px;">
      <input 
        id="browser-input"
        placeholder="Search Google..."
        style="
          flex:1;
          padding:10px;
          background:#00111a;
          border:1px solid #00eaff55;
          color:#dffaff;
          outline:none;
        "
      >

      <button 
        id="browser-go"
        style="
          padding:10px 18px;
          background:#00eaff;
          border:none;
          cursor:pointer;
          font-weight:bold;
        "
      >
        Search
      </button>
    </div>

    <div 
      id="browser-page"
      style="
        flex:1;
        overflow:auto;
        background:#01060d;
        padding:20px;
        color:#dffaff;
      "
    >
      <h2>🌐 TITAN Browser</h2>
      <p>Search something to open results in a new tab.</p>
    </div>
  `);

  const input = win.querySelector("#browser-input");
  const goBtn = win.querySelector("#browser-go");

  function search() {
    const q = input.value.trim();

    if (!q) return;

    const url = "https://www.google.com/search?q=" + encodeURIComponent(q);

    window.open(url, "_blank");
  }

  goBtn.onclick = search;

  input.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      search();
    }
  });
}

function openSettings() {

  createWindow("Settings", `

    <h2>System Settings</h2>

    <ul>
      <li>Theme: Cyber Neon</li>
      <li>Notifications: Enabled</li>
      <li>Auto-lock: 3 minutes</li>
      <li>Current User: ${currentUser ? currentUser.name : "Unknown"}</li>
      <li>Version: TITAN‑OS v1.0</li>
    </ul>

  `);
}

// ============================================================
// APP LAUNCHER
// ============================================================

function launchApp(app) {

  if (app === "terminal") openTerminal();
  if (app === "explorer") openExplorer();
  if (app === "monitor") openMonitor();
  if (app === "browser") openBrowser();
  if (app === "settings") openSettings();
}
