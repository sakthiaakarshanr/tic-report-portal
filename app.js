
 // Paste your deployed Apps Script /exec URL here.
const PUBLIC_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwyOlK7oWgqTP3my-hYB0kwggYZoIp3OOtpbejqMh7G61k5Yax6yH3UxK9qiw_n6F_1Mg/exec";

// Set your Admin password before publishing.
// Note: Frontend password is only a basic UI lock, not secure authentication.
const ADMIN_PASSWORD = "sastratic2026";

const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED = new Set(["pdf", "docx", "zip"]);
const CHUNK_SIZE = 3 * 1024 * 1024;

const $ = (id) => document.getElementById(id);

const form = $("uploadForm");
const fileInput = $("fileInput");
const dropzone = $("dropzone");
const statusBox = $("status");
const adminStatus = $("adminStatus");
const adminLogin = $("adminLogin");
const adminPanel = $("adminPanel");
const loginStatus = $("loginStatus");

let adminLoggedIn = false;
let selectedFile = null;

// Students use the public endpoint configured in this file.
// Admin's locally saved URL can override it in mam's browser.
function scriptUrl() {
  return (
    localStorage.getItem("ticAppsScriptUrl") ||
    (
      PUBLIC_APPS_SCRIPT_URL.startsWith(
        "https://script.google.com/macros/s/"
      )
        ? PUBLIC_APPS_SCRIPT_URL
        : ""
    )
  );
}

function setStatus(el, message, type = "info") {
  el.hidden = false;
  el.className = `status ${type}`;
  el.textContent = message;
}

function hideStatus(el) {
  el.hidden = true;
}

function safeName(s) {
  return s
    .trim()
    .replace(/[\\/:*?"<>|#%{}~]/g, "_")
    .replace(/\s+/g, " ")
    .slice(0, 100);
}

function validate(file) {
  const ext = (file.name.split(".").pop() || "").toLowerCase();

  if (!ALLOWED.has(ext)) {
    throw new Error("Only PDF, DOCX and ZIP files are accepted.");
  }

  if (file.size > MAX_BYTES) {
    throw new Error("The selected file is larger than 50 MB.");
  }

  if (file.size === 0) {
    throw new Error("The selected file is empty.");
  }
}

function showFile(file) {
  selectedFile = file;

  $("fileLabel").textContent = file.name;
  $("fileMeta").hidden = false;
  $("fileMeta").textContent =
    `${(file.size / 1024 / 1024).toFixed(2)} MB · ${file.type || "file"}`;
}

// File picker validation
fileInput.addEventListener("change", () => {
  if (!fileInput.files[0]) return;

  try {
    validate(fileInput.files[0]);
    showFile(fileInput.files[0]);
    hideStatus(statusBox);
  } catch (e) {
    fileInput.value = "";
    selectedFile = null;
    setStatus(statusBox, e.message, "error");
  }
});

// Drag and drop styling
["dragenter", "dragover"].forEach((eventName) => {
  dropzone.addEventListener(eventName, (e) => {
    e.preventDefault();
    dropzone.classList.add("drag");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropzone.addEventListener(eventName, (e) => {
    e.preventDefault();
    dropzone.classList.remove("drag");
  });
});

// Drag and drop file selection
dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (!file) return;

  try {
    validate(file);
    showFile(file);
    hideStatus(statusBox);
  } catch (err) {
    setStatus(statusBox, err.message, "error");
  }
});

// Admin button: show login first
$("adminToggle").addEventListener("click", () => {
  if (adminLoggedIn) {
    adminPanel.hidden = !adminPanel.hidden;
  } else {
    adminLogin.hidden = !adminLogin.hidden;
    adminPanel.hidden = true;
  }

  const target =
    adminLoggedIn && !adminPanel.hidden
      ? adminPanel
      : adminLogin;

  if (!target.hidden) {
    target.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }
});

// Admin password verification
$("adminLoginForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const enteredPassword = $("adminPassword").value;

  if (enteredPassword !== ADMIN_PASSWORD) {
    setStatus(
      loginStatus,
      "Incorrect password. Please try again.",
      "error"
    );

    $("adminPassword").value = "";
    return;
  }

  adminLoggedIn = true;
  adminLogin.hidden = true;
  adminPanel.hidden = false;

  $("adminPassword").value = "";

  $("scriptUrl").value =
    localStorage.getItem("ticAppsScriptUrl") ||
    PUBLIC_APPS_SCRIPT_URL;

  hideStatus(loginStatus);

  adminPanel.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
});

// Admin logout
$("adminLogout").addEventListener("click", () => {
  adminLoggedIn = false;
  adminPanel.hidden = true;
  adminLogin.hidden = true;
  $("adminPassword").value = "";
});

// Save Apps Script URL
$("saveUrl").addEventListener("click", () => {
  const url = $("scriptUrl").value.trim();

  if (
    !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(?:\?.*)?$/.test(url)
  ) {
    setStatus(
      adminStatus,
      "Paste the deployed Apps Script URL ending in /exec.",
      "error"
    );
    return;
  }

  localStorage.setItem("ticAppsScriptUrl", url);

  setStatus(
    adminStatus,
    "Connection URL saved in this browser.",
    "ok"
  );
});

// Test Drive connection
$("testDrive").addEventListener("click", async () => {
  const url = scriptUrl();

  if (!url) {
    setStatus(
      adminStatus,
      "Save the Apps Script URL first.",
      "error"
    );
    return;
  }

  setStatus(adminStatus, "Checking Drive folder…");

  try {
    const response = await fetch(
      `${url}?action=setup&ts=${Date.now()}`,
      {
        redirect: "follow"
      }
    );

    const data = await response.json();

    if (!data.ok) {
      throw new Error(data.error || "Drive setup failed");
    }

    setStatus(
      adminStatus,
      `Connected. Folder ready: ${data.folderName}`,
      "ok"
    );
  } catch (e) {
    setStatus(
      adminStatus,
      `Could not reach Apps Script: ${e.message}. Check deployment access and URL.`,
      "error"
    );
  }
});

// Convert file chunk to Base64
function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(reader.result.split(",")[1]);
    };

    reader.onerror = () => reject(reader.error);

    reader.readAsDataURL(blob);
  });
}

// Send JSON payload to Apps Script
async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(payload),
    redirect: "follow"
  });

  const data = await response.json();

  if (!data.ok) {
    throw new Error(data.error || "Upload request failed");
  }

  return data;
}

// Student report submission
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideStatus(statusBox);

  const name = $("studentName").value.trim();
  const regNo = $("regNo").value.trim();
  const file = selectedFile || fileInput.files[0];
  const url = scriptUrl();

  if (!name || !regNo) {
    setStatus(
      statusBox,
      "Enter your name and registration number.",
      "error"
    );
    return;
  }

  if (!file) {
    setStatus(
      statusBox,
      "Choose your report file first.",
      "error"
    );
    return;
  }

  if (!url) {
    setStatus(
      statusBox,
      "Mam must configure the Google Drive connection before submissions are enabled.",
      "error"
    );
    return;
  }

  try {
    validate(file);
  } catch (err) {
    setStatus(statusBox, err.message, "error");
    return;
  }

  const button = $("submitBtn");
  button.disabled = true;
  button.textContent = "Preparing upload…";

  try {
    const extension = file.name
      .split(".")
      .pop()
      .toLowerCase();

    const filename =
      `${safeName(name)}_${safeName(regNo)}_Report.${extension}`;

    // Start upload session
    const start = await postJson(url, {
      action: "start",
      studentName: name,
      regNo: regNo,
      filename: filename,
      fileSize: file.size,
      mimeType: file.type || "application/octet-stream"
    });

    const sessionId = start.sessionId;
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

    // Upload chunks
    for (let i = 0; i < totalChunks; i++) {
      button.textContent =
        `Uploading ${Math.round((i / totalChunks) * 100)}%…`;

      const chunk = file.slice(
        i * CHUNK_SIZE,
        Math.min(
          file.size,
          (i + 1) * CHUNK_SIZE
        )
      );

      const base64 = await toBase64(chunk);

      await postJson(url, {
        action: "chunk",
        sessionId: sessionId,
        index: i,
        chunkBase64: base64
      });
    }

    // Finish upload
    button.textContent = "Finalising in Google Drive…";

    const done = await postJson(url, {
      action: "finish",
      sessionId: sessionId
    });

    setStatus(
      statusBox,
      `Report submitted successfully! Saved as ${done.filename}.`,
      "ok"
    );

    form.reset();
    selectedFile = null;

    $("fileLabel").textContent =
      "Choose a file or drag it here";

    $("fileMeta").hidden = true;

  } catch (err) {
    setStatus(
      statusBox,
      `Upload failed: ${err.message}. Please retry or contact mam.`,
      "error"
    );
  } finally {
    button.disabled = false;
    button.innerHTML = 'Submit report <span>↗</span>';
  }
});
