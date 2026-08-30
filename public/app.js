(() => {
  "use strict";

  const API = "/api/v2";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const state = {
    settings: {},
    profile: null,
    models: [],
    conversations: [],
    currentConversationId: null,
    currentMessages: [],
    currentFile: null,
    editorFontSize: 14,
    abortController: null,
    tts: {
      online: false,
      voices: [],
      autoSpeak: false,
      voice: "",
      speed: 1,
      pitch: 0,
      volume: 0.85,
      context: null,
      buffer: null,
      source: null,
      gain: null,
      offset: 0,
      startedAt: 0,
      playing: false,
      lastText: "",
    },
    logs: [],
    resources: {},
    sidebarCollapsed: localStorage.getItem("studio.sidebarCollapsed") === "true",
    generation: {
      temperature: 0.2,
      top_p: 0.9,
      top_k: 40,
      num_ctx: 32768,
      num_predict: 8192,
      repeat_penalty: 1.1,
      keepAlive: "30m",
    },
  };

  const pageMeta = {
    home: ["Home", "Welcome to your offline developer studio"],
    chat: ["Chat", "Streaming conversations with Ollama models"],
    workspace: ["Workspace", "Files, folders, code search and editing"],
    "system-designs": ["System Design", "Architecture decisions and design records"],
    algorithms: ["Algorithms", "Algorithm studies, complexity and implementation notes"],
    refactors: ["Refactor Lab", "Refactoring plans, risks and confidence notes"],
    system: ["System", "Telemetry, database and safe commands"],
    logs: ["Logs", "Observable local application activity"],
    settings: ["Settings", "Profile, models, appearance and networking"],
  };

  const resourceCopy = {
    "system-designs": ["System Design", "Store architecture decisions, flows, constraints and trade-offs.", "Design title", "Components, flows, constraints, trade-offs, Mermaid source..."],
    algorithms: ["Algorithms", "Record algorithm ideas, complexity and test cases.", "Algorithm name", "Problem, approach, complexity, examples and edge cases..."],
    refactors: ["Refactor Lab", "Track refactoring targets, risks and confidence.", "Refactor target", "Current issue, proposed change, risk and expected result..."],
  };

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
  }

  function formatBytes(bytes = 0) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** power).toFixed(power > 1 ? 1 : 0)} ${units[power]}`;
  }

  function formatDuration(ms = 0) {
    return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
  }

  function formatUptime(seconds = 0) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`;
  }

  function toast(title, message = "") {
    const region = $("#toastRegion");
    if (!region) return;
    const item = document.createElement("div");
    item.className = "toast";
    item.innerHTML = `<strong>${escapeHtml(title)}</strong>${message ? `<span>${escapeHtml(message)}</span>` : ""}`;
    region.append(item);
    setTimeout(() => item.remove(), 3600);
  }

  async function api(path, options = {}, timeoutMs = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${API}${path}`, {
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        signal: options.signal || controller.signal,
      });
      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json") ? await response.json() : await response.text();
      if (!response.ok) {
        const message = payload?.error?.message || payload?.message || String(payload || `Request failed with ${response.status}`);
        throw new Error(message);
      }
      return payload?.data ?? payload;
    } finally {
      clearTimeout(timer);
    }
  }

  function updateClock() {
    const now = new Date();
    const time = $("#welcomeTime");
    const message = $("#welcomeMessage");
    if (time) time.textContent = new Intl.DateTimeFormat([], { weekday: "long", hour: "2-digit", minute: "2-digit" }).format(now);
    const hour = now.getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    const name = state.profile?.name && state.profile.name !== "Developer" ? `, ${state.profile.name}` : "";
    if (message) message.textContent = `${greeting}${name}. How can I help?`;
  }

  function setSidebar(collapsed) {
    state.sidebarCollapsed = Boolean(collapsed);
    $("#appShell")?.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
    localStorage.setItem("studio.sidebarCollapsed", String(state.sidebarCollapsed));
    const open = $("#sidebarOpenBtn");
    if (open) open.hidden = !state.sidebarCollapsed;
  }

  function navigate(view) {
    if (!pageMeta[view]) return;
    $$(".view").forEach((section) => section.classList.toggle("active", section.dataset.view === view));
    $$(".nav-item").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
    const [title, subtitle] = pageMeta[view];
    $("#pageTitle").textContent = title;
    $("#pageSubtitle").textContent = subtitle;
    if (view === "chat") loadConversations();
    if (view === "workspace") loadWorkspace();
    if (resourceCopy[view]) loadResourceView(view);
    if (view === "system") loadSystemSection();
    if (view === "logs") loadLogs();
  }

  function applyOllamaStatus(result) {
    const online = Boolean(result?.online);
    const label = $("#ollamaLabel");
    const dot = $("#ollamaDot");
    if (label) label.textContent = online ? "Ollama online" : "Ollama offline";
    if (dot) dot.className = `status-dot ${online ? "online" : "offline"}`;
  }

  async function loadModels() {
    try {
      const data = await api("/models", {}, 3500);
      state.models = Array.isArray(data?.models) ? data.models : [];
      const select = $("#modelSelect");
      const current = String(state.settings["model.default"] || select.value || "");
      select.innerHTML = state.models.length
        ? state.models.map((model) => {
            const name = String(model.name || model.model || "Unknown model");
            return `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`;
          }).join("")
        : '<option value="">No Ollama models detected</option>';
      const names = state.models.map((model) => String(model.name || model.model || ""));
      if (current && names.includes(current)) select.value = current;
      else if (state.models[0]) select.value = String(state.models[0].name || state.models[0].model || "");
      $("#welcomeModelLabel").textContent = select.value || "Local model unavailable";
      return state.models;
    } catch (error) {
      state.models = [];
      $("#modelSelect").innerHTML = '<option value="">Ollama unavailable</option>';
      $("#welcomeModelLabel").textContent = "Ollama unavailable";
      applyOllamaStatus({ online: false });
      return [];
    }
  }

  function applyProfile() {
    if (!state.profile) return;
    $("#profileName").textContent = state.profile.name || "Developer";
    $("#profileNameInput").value = state.profile.name || "Developer";
    $("#profileRoleInput").value = state.profile.role || "Software Developer";
    $("#profileGithubInput").value = state.profile.githubUrl || "";
    const image = state.profile.imageData || "/assets/developer.svg";
    $("#profileImage").src = image;
    $("#settingsProfileImage").src = image;
    updateClock();
  }

  function profileSettings(name) {
    const saved = state.settings[`generation.${name}`];
    if (saved && typeof saved === "object") return saved;
    if (name === "fast") return { temperature: 0.2, top_p: 0.85, top_k: 30, num_ctx: 8192, num_predict: 2048, repeat_penalty: 1.05, keepAlive: "5m" };
    if (name === "balanced") return { temperature: 0.3, top_p: 0.9, top_k: 40, num_ctx: 16384, num_predict: 4096, repeat_penalty: 1.1, keepAlive: "15m" };
    return { temperature: 0.2, top_p: 0.9, top_k: 40, num_ctx: 32768, num_predict: 8192, repeat_penalty: 1.1, keepAlive: "30m" };
  }

  function applySettings() {
    const theme = String(state.settings["appearance.theme"] || "graphite");
    const codeTheme = String(state.settings["appearance.codeTheme"] || "midnight");
    const codeFont = String(state.settings["appearance.codeFont"] || "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace");
    state.editorFontSize = Number(state.settings["appearance.codeFontSize"] || 14);
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.codeTheme = codeTheme;
    document.documentElement.style.setProperty("--code-font", codeFont);
    document.documentElement.style.setProperty("--code-size", `${state.editorFontSize}px`);
    document.documentElement.style.setProperty("--motion", String(state.settings["appearance.animationSpeed"] ?? 1));
    $("#themeSelect").value = theme;
    $("#codeThemeSelect").value = codeTheme;
    $("#codeFontSelect").value = codeFont;
    $("#fontSizeValue").textContent = `${state.editorFontSize}px`;
    $("#editorFontLabel").textContent = `${state.editorFontSize}px`;
    $("#animationValue").textContent = `${Number(state.settings["appearance.animationSpeed"] ?? 1).toFixed(1)}x`;
    const profile = String(state.settings["model.profile"] || "heavy");
    $("#profileSelect").value = profile;
    state.generation = { ...state.generation, ...profileSettings(profile) };
    syncGenerationControls();
    $("#hostInput").value = String(state.settings["network.host"] || "127.0.0.1");
    $("#portValue").textContent = String(state.settings["network.port"] || 9367);
    $("#networkModeSelect").value = String(state.settings["network.mode"] || "local-only");
    $("#ollamaUrlInput").value = String(state.settings["network.ollamaUrl"] || "http://127.0.0.1:11434");
    state.tts.autoSpeak = Boolean(state.settings["tts.autoSpeak"] ?? false);
    state.tts.voice = String(state.settings["tts.voice"] || "");
    state.tts.speed = Number(state.settings["tts.speed"] ?? 1);
    state.tts.pitch = Number(state.settings["tts.pitch"] ?? 0);
    state.tts.volume = Number(state.settings["tts.volume"] ?? 0.85);
  }

  function syncGenerationControls() {
    $("#temperatureValue").textContent = Number(state.generation.temperature).toFixed(1);
    $("#temperatureRange").value = String(state.generation.temperature);
    $("#contextValue").textContent = String(state.generation.num_ctx);
    $("#contextRange").value = String(state.generation.num_ctx);
    $("#predictValue").textContent = String(state.generation.num_predict);
    $("#predictRange").value = String(state.generation.num_predict);
  }

  async function loadConversations() {
    try {
      state.conversations = await api("/conversations");
      renderConversations();
    } catch (error) {
      toast("Conversation load failed", error.message);
    }
  }

  function renderConversations() {
    const list = $("#conversationList");
    if (!list) return;
    if (!state.conversations.length) {
      list.innerHTML = '<div class="empty-state">No conversations yet.</div>';
      return;
    }
    list.innerHTML = state.conversations.map((item) => `<button class="conversation-item ${item.id === state.currentConversationId ? "active" : ""}" data-conversation-id="${item.id}" type="button"><strong>${escapeHtml(item.title)}</strong><span>${new Date(item.updatedAt).toLocaleString()}</span></button>`).join("");
    $$('[data-conversation-id]', list).forEach((button) => button.addEventListener("click", () => selectConversation(button.dataset.conversationId)));
  }

  async function openConversationsModal() {
    showModal(
      "Conversations",
      "Stored locally",
      '<div class="modal-section-actions"><span class="muted small">Select a conversation to continue.</span><button class="ghost danger-text" id="deleteAllConversationsModalBtn" type="button">Delete all</button></div><div id="conversationList" class="conversation-list modal-conversation-list"><div class="modal-loading">Loading conversations...</div></div>'
    );
    await loadConversations();
    $("#deleteAllConversationsModalBtn")?.addEventListener("click", deleteAllConversations);
  }

  async function deleteAllConversations() {
    if (!confirm("Delete all conversations from the local database?")) return;
    await api("/conversations", { method: "DELETE" });
    state.currentConversationId = null;
    state.currentMessages = [];
    renderMessages();
    await loadConversations();
    $("#chatTitle").textContent = "New conversation";
    $("#chatMeta").textContent = "Ready";
    toast("Conversations deleted");
  }

  async function selectConversation(id) {
    const conversation = await api(`/conversations/${encodeURIComponent(id)}`);
    state.currentConversationId = id;
    state.currentMessages = conversation.messages || [];
    $("#chatTitle").textContent = conversation.title || "Conversation";
    $("#chatMeta").textContent = `${state.currentMessages.length} messages`;
    renderConversations();
    renderMessages();
    if ($("#modal")?.open) $("#modal").close();
    navigate("chat");
  }

  function syntaxHighlight(code) {
    let safe = escapeHtml(code);
    safe = safe.replace(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, '<span class="tok-comment">$1</span>');
    safe = safe.replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;|`[^`]*?`)/g, '<span class="tok-string">$1</span>');
    safe = safe.replace(/\b(const|let|var|function|return|if|else|for|while|class|interface|type|import|from|export|async|await|new|throw|try|catch|extends|implements|public|private|protected|static|switch|case|break|continue|true|false|null|undefined)\b/g, '<span class="tok-keyword">$1</span>');
    safe = safe.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-number">$1</span>');
    return safe;
  }

  function renderMarkdown(content) {
    const parts = String(content || "").split(/```([\w#+.-]*)\n([\s\S]*?)```/g);
    let html = "";
    for (let index = 0; index < parts.length; index += 3) {
      const text = parts[index] || "";
      html += `<div class="message-text">${escapeHtml(text).replace(/\n/g, "<br>")}</div>`;
      if (index + 2 < parts.length) {
        const language = parts[index + 1] || "code";
        const code = parts[index + 2] || "";
        html += `<div class="code-block"><div class="code-block-head"><span>${escapeHtml(language)}</span><button class="ghost copy-code" type="button" data-code="${encodeURIComponent(code)}">Copy</button></div><pre><code>${syntaxHighlight(code)}</code></pre></div>`;
      }
    }
    return html;
  }

  function speechTextFromMarkdown(content) {
    return String(content || "")
      .replace(/```[\s\S]*?```/g, " Code block omitted. ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
      .replace(/[#>*_~|-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 20000);
  }

  function ensureAudioContext() {
    if (!state.tts.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("Web Audio is not supported by this browser");
      state.tts.context = new AudioContextClass();
      state.tts.gain = state.tts.context.createGain();
      state.tts.gain.gain.value = state.tts.volume;
      state.tts.gain.connect(state.tts.context.destination);
    }
    return state.tts.context;
  }

  function stopTts(reset = true) {
    if (state.tts.source) {
      state.tts.source.onended = null;
      try { state.tts.source.stop(); } catch {}
      state.tts.source.disconnect();
      state.tts.source = null;
    }
    state.tts.playing = false;
    if (reset) state.tts.offset = 0;
    updateTtsPlaybackUi();
  }

  function pauseTts() {
    if (!state.tts.playing || !state.tts.context || !state.tts.source) return;
    const elapsed = state.tts.context.currentTime - state.tts.startedAt;
    state.tts.offset = Math.min((state.tts.offset + elapsed), state.tts.buffer?.duration || 0);
    stopTts(false);
  }

  async function playTts() {
    if (!state.tts.buffer) {
      if (state.tts.lastText) return synthesizeAndPlay(state.tts.lastText);
      return toast("No speech loaded", "Use Speak on an assistant response first.");
    }
    const context = ensureAudioContext();
    if (context.state === "suspended") await context.resume();
    if (state.tts.playing) return;
    if (state.tts.offset >= state.tts.buffer.duration - 0.05) state.tts.offset = 0;

    const source = context.createBufferSource();
    source.buffer = state.tts.buffer;
    source.detune.value = state.tts.pitch * 100;
    source.connect(state.tts.gain);
    state.tts.gain.gain.value = state.tts.volume;
    state.tts.source = source;
    state.tts.startedAt = context.currentTime;
    state.tts.playing = true;
    source.onended = () => {
      if (state.tts.source !== source) return;
      state.tts.source = null;
      state.tts.playing = false;
      state.tts.offset = 0;
      updateTtsPlaybackUi();
    };
    source.start(0, state.tts.offset);
    updateTtsPlaybackUi();
  }

  async function synthesizeSpeech(text) {
    const speechText = speechTextFromMarkdown(text);
    if (!speechText) throw new Error("There is no speakable text in this response");
    stopTts();
    state.tts.lastText = speechText;
    const response = await fetch(`${API}/tts/synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: speechText,
        voice: state.tts.voice || undefined,
        speed: state.tts.speed,
      }),
    });
    if (!response.ok) {
      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json") ? await response.json() : await response.text();
      throw new Error(payload?.error?.message || payload?.message || String(payload || `TTS failed with ${response.status}`));
    }
    const context = ensureAudioContext();
    const arrayBuffer = await response.arrayBuffer();
    state.tts.buffer = await context.decodeAudioData(arrayBuffer.slice(0));
    state.tts.offset = 0;
    return state.tts.buffer;
  }

  async function synthesizeAndPlay(text) {
    try {
      updateTtsStatusText("Generating speech...");
      await synthesizeSpeech(text);
      await playTts();
      updateTtsStatusText("Playing locally");
    } catch (error) {
      updateTtsStatusText("Speech unavailable");
      toast("Voice playback failed", error.message);
    }
  }

  async function loadTtsStatus() {
    try {
      const status = await api("/tts/status", {}, 3500);
      state.tts.online = Boolean(status?.online);
      return status;
    } catch (error) {
      state.tts.online = false;
      return { online: false, engine: "Piper", error: error.message };
    }
  }

  async function loadTtsVoices() {
    if (!state.tts.online) return [];
    try {
      state.tts.voices = await api("/tts/voices", {}, 5000);
      if (!state.tts.voice && state.tts.voices[0]) state.tts.voice = state.tts.voices[0].id;
      return state.tts.voices;
    } catch {
      state.tts.voices = [];
      return [];
    }
  }

  function updateTtsStatusText(text) {
    const node = $("#ttsPlaybackStatus");
    if (node) node.textContent = text;
  }

  function updateTtsPlaybackUi() {
    const play = $("#ttsPlayBtn");
    const pause = $("#ttsPauseBtn");
    const stop = $("#ttsStopBtn");
    if (play) play.disabled = state.tts.playing;
    if (pause) pause.disabled = !state.tts.playing;
    if (stop) stop.disabled = !state.tts.playing && state.tts.offset === 0;
    if ($("#ttsPlaybackStatus")) $("#ttsPlaybackStatus").textContent = state.tts.playing ? "Playing locally" : state.tts.buffer ? "Ready" : "No audio loaded";
  }

  function syncTtsControls() {
    const speed = $("#ttsSpeedValue");
    const pitch = $("#ttsPitchValue");
    const volume = $("#ttsVolumeValue");
    if (speed) speed.textContent = `${state.tts.speed.toFixed(1)}x`;
    if (pitch) pitch.textContent = `${state.tts.pitch > 0 ? "+" : ""}${state.tts.pitch.toFixed(0)} st`;
    if (volume) volume.textContent = `${Math.round(state.tts.volume * 100)}%`;
    if ($("#ttsSpeedRange")) $("#ttsSpeedRange").value = String(state.tts.speed);
    if ($("#ttsPitchRange")) $("#ttsPitchRange").value = String(state.tts.pitch);
    if ($("#ttsVolumeRange")) $("#ttsVolumeRange").value = String(state.tts.volume);
    if ($("#ttsAutoSpeak")) $("#ttsAutoSpeak").checked = state.tts.autoSpeak;
    if (state.tts.gain) state.tts.gain.gain.value = state.tts.volume;
    if (state.tts.source) state.tts.source.detune.value = state.tts.pitch * 100;
    updateTtsPlaybackUi();
  }

  function adjustTts(key, delta) {
    const ranges = { speed: [0.5, 2], pitch: [-6, 6], volume: [0, 1] };
    const [min, max] = ranges[key];
    const decimals = key === "pitch" ? 0 : 2;
    state.tts[key] = Number(Math.max(min, Math.min(max, state.tts[key] + delta)).toFixed(decimals));
    syncTtsControls();
  }

  async function saveTtsSettings() {
    const voiceSelect = $("#ttsVoiceSelect");
    if (voiceSelect?.value) state.tts.voice = voiceSelect.value;
    state.tts.autoSpeak = Boolean($("#ttsAutoSpeak")?.checked);
    const values = {
      "tts.autoSpeak": state.tts.autoSpeak,
      "tts.voice": state.tts.voice,
      "tts.speed": state.tts.speed,
      "tts.pitch": state.tts.pitch,
      "tts.volume": state.tts.volume,
    };
    state.settings = await api("/settings", { method: "PATCH", body: JSON.stringify(values) });
    toast("Voice settings saved", "Speech remains local through Piper.");
  }

  async function openVoiceSettingsModal() {
    showModal("Voice", "Local Piper text-to-speech", '<div class="modal-loading">Checking local speech engine...</div>');
    const status = await loadTtsStatus();
    await loadTtsVoices();
    const voices = state.tts.voices.length
      ? state.tts.voices.map((voice) => `<option value="${escapeHtml(voice.id)}" ${voice.id === state.tts.voice ? "selected" : ""}>${escapeHtml(voice.name)} · ${escapeHtml(voice.language)}</option>`).join("")
      : '<option value="">No Piper voices detected</option>';
    $("#modalBody").innerHTML = `
      <div class="voice-panel">
        <div class="voice-engine-row"><div><strong>Piper local TTS</strong><span>${escapeHtml(status.url || "http://127.0.0.1:5000")}</span></div><span class="badge ${status.online ? "ok" : "fail"}">${status.online ? `Online · ${status.latencyMs || 0} ms` : "Offline"}</span></div>
        ${status.online ? "" : '<div class="notice">Piper is not running. Install it with <code>bash scripts/install-piper.sh</code>, then start it with <code>bash scripts/start-piper.sh</code>.</div>'}
        <label>Voice<select id="ttsVoiceSelect" class="select">${voices}</select></label>
        <label class="switch-row"><span><strong>Automatically speak assistant replies</strong><small>Generate speech after each completed answer</small></span><input id="ttsAutoSpeak" type="checkbox"></label>

        <div class="voice-setting"><div><strong>Speed</strong><span>Generated by Piper</span></div><div class="stepper"><button data-tts-step="speed" data-delta="-0.1" type="button">−</button><output id="ttsSpeedValue">1.0x</output><button data-tts-step="speed" data-delta="0.1" type="button">+</button></div></div>
        <input class="range" id="ttsSpeedRange" type="range" min="0.5" max="2" step="0.1">

        <div class="voice-setting"><div><strong>Pitch</strong><span>Playback pitch in semitones</span></div><div class="stepper"><button data-tts-step="pitch" data-delta="-1" type="button">−</button><output id="ttsPitchValue">0 st</output><button data-tts-step="pitch" data-delta="1" type="button">+</button></div></div>
        <input class="range" id="ttsPitchRange" type="range" min="-6" max="6" step="1">

        <div class="voice-setting"><div><strong>Volume</strong><span>Local playback gain</span></div><div class="stepper"><button data-tts-step="volume" data-delta="-0.05" type="button">−</button><output id="ttsVolumeValue">85%</output><button data-tts-step="volume" data-delta="0.05" type="button">+</button></div></div>
        <input class="range" id="ttsVolumeRange" type="range" min="0" max="1" step="0.05">

        <div class="voice-test"><label>Test phrase<input id="ttsTestText" value="Hello. Your local assistant voice is ready."></label></div>
        <div class="voice-playback"><button class="primary icon-label-btn" id="ttsTestBtn" type="button"><svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><span>Generate and play</span></button><button class="secondary" id="ttsPlayBtn" type="button">Play</button><button class="secondary" id="ttsPauseBtn" type="button">Pause</button><button class="secondary" id="ttsStopBtn" type="button">Stop</button></div>
        <div class="voice-playback-status" id="ttsPlaybackStatus">No audio loaded</div>
        <button class="primary full" id="saveTtsSettingsBtn" type="button">Save voice settings</button>
      </div>`;
    syncTtsControls();
    $$("[data-tts-step]", $("#modalBody")).forEach((button) => button.addEventListener("click", () => adjustTts(button.dataset.ttsStep, Number(button.dataset.delta))));
    $("#ttsSpeedRange")?.addEventListener("input", (event) => { state.tts.speed = Number(event.target.value); syncTtsControls(); });
    $("#ttsPitchRange")?.addEventListener("input", (event) => { state.tts.pitch = Number(event.target.value); syncTtsControls(); });
    $("#ttsVolumeRange")?.addEventListener("input", (event) => { state.tts.volume = Number(event.target.value); syncTtsControls(); });
    $("#ttsVoiceSelect")?.addEventListener("change", (event) => { state.tts.voice = event.target.value; });
    $("#ttsAutoSpeak")?.addEventListener("change", (event) => { state.tts.autoSpeak = event.target.checked; });
    $("#ttsTestBtn")?.addEventListener("click", () => synthesizeAndPlay($("#ttsTestText").value));
    $("#ttsPlayBtn")?.addEventListener("click", playTts);
    $("#ttsPauseBtn")?.addEventListener("click", pauseTts);
    $("#ttsStopBtn")?.addEventListener("click", () => stopTts());
    $("#saveTtsSettingsBtn")?.addEventListener("click", saveTtsSettings);
  }

  function renderMessages() {
    const container = $("#messages");
    if (!state.currentMessages.length) {
      container.innerHTML = '<div class="chat-empty"><strong>Start a conversation</strong><span>Your messages stay on this machine.</span></div>';
      return;
    }
    container.innerHTML = state.currentMessages.map((message) => {
      const timestamp = message.createdAt ? new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
      const metrics = message.role === "assistant" ? `<span>${message.responseTokens || 0} tokens</span><span>${formatDuration(message.responseMs || 0)}</span>` : "";
      return `<article class="message ${message.role}" data-message-id="${message.id || ""}"><div class="message-head"><strong>${message.role === "assistant" ? "Assistant" : "You"}</strong><span>${timestamp}</span></div><div class="message-body">${renderMarkdown(message.content)}</div>${message.role === "assistant" ? `<div class="message-actions"><button class="ghost speak-message icon-label-btn" type="button"><svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 7 9H4v6h3l4 4zM15 9a4 4 0 0 1 0 6"/></svg><span>Speak</span></button><button class="ghost rank-confidence" type="button">Rank confidence</button>${metrics}</div>` : ""}</article>`;
    }).join("");
    bindMessageActions(container);
    container.scrollTop = container.scrollHeight;
  }

  function bindMessageActions(root) {
    $$(".copy-code", root).forEach((button) => button.addEventListener("click", async () => {
      await navigator.clipboard?.writeText(decodeURIComponent(button.dataset.code || ""));
      toast("Code copied");
    }));
    $$(".speak-message", root).forEach((button) => button.addEventListener("click", () => {
      const article = button.closest(".message");
      const index = [...root.querySelectorAll(".message")].indexOf(article);
      const message = state.currentMessages[index];
      if (message?.role === "assistant") synthesizeAndPlay(message.content);
    }));
    $$(".rank-confidence", root).forEach((button) => button.addEventListener("click", () => {
      const article = button.closest(".message");
      const index = [...root.querySelectorAll(".message")].indexOf(article);
      rankConfidence(index);
    }));
  }

  function appendLiveMessage() {
    const container = $("#messages");
    if (container.querySelector(".chat-empty")) container.innerHTML = "";
    const article = document.createElement("article");
    article.className = "message assistant live";
    article.innerHTML = `<div class="message-head"><strong>Assistant</strong><span>now</span></div><div class="message-body"><div class="message-text"></div></div>`;
    container.append(article);
    container.scrollTop = container.scrollHeight;
    return article;
  }

  async function sendChat(event, forcedPrompt = null) {
    event?.preventDefault?.();
    const input = $("#promptInput");
    const prompt = String(forcedPrompt ?? input.value).trim();
    if (!prompt) return;
    const model = $("#modelSelect").value;
    if (!model) return toast("No local model available", "Check Ollama and install a model first.");
    if (state.tts.autoSpeak) {
      try {
        const context = ensureAudioContext();
        if (context.state === "suspended") context.resume().catch(() => {});
      } catch {}
    }

    if (forcedPrompt !== null) input.value = prompt;
    const userMessage = { role: "user", content: prompt, createdAt: new Date().toISOString() };
    state.currentMessages.push(userMessage);
    renderMessages();
    input.value = "";
    $("#liveTokens").textContent = "0";
    $("#responseTime").textContent = "0 ms";
    $("#chatMeta").textContent = "Generating...";
    $("#stopBtn").disabled = false;

    const live = appendLiveMessage();
    const liveText = $(".message-text", live);
    let assistant = "";
    let responseTokens = 0;
    const started = performance.now();
    const timer = setInterval(() => {
      $("#responseTime").textContent = formatDuration(performance.now() - started);
      const roughTokens = Math.max(responseTokens, Math.ceil(assistant.length / 4));
      $("#liveTokens").textContent = String(roughTokens);
      $("#contextUse").textContent = `${Math.min(100, Math.round(((roughTokens + prompt.length / 4) / Math.max(1, state.generation.num_ctx)) * 100))}%`;
    }, 120);

    const controller = new AbortController();
    state.abortController = controller;
    const priorMessages = state.currentMessages.filter((message) => ["user", "assistant", "system"].includes(message.role)).map(({ role, content }) => ({ role, content }));
    const payload = {
      conversationId: state.currentConversationId,
      model,
      messages: priorMessages,
      options: {
        temperature: Number(state.generation.temperature),
        top_p: Number(state.generation.top_p),
        top_k: Number(state.generation.top_k),
        num_ctx: Number(state.generation.num_ctx),
        num_predict: Number(state.generation.num_predict),
        repeat_penalty: Number(state.generation.repeat_penalty),
      },
      keepAlive: state.generation.keepAlive,
    };

    try {
      const response = await fetch(`${API}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const text = await response.text();
        throw new Error(text || `Chat request failed with ${response.status}`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let doneMeta = null;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const raw of lines) {
          if (!raw.trim()) continue;
          const line = JSON.parse(raw);
          if (line.type === "studio.error") throw new Error(line.message || "Ollama generation failed");
          if (line.type === "studio.done") {
            doneMeta = line;
            state.currentConversationId = line.conversationId;
            responseTokens = Number(line.responseTokens || 0);
            continue;
          }
          const piece = line.message?.content || "";
          if (piece) {
            assistant += piece;
            liveText.innerHTML = renderMarkdown(assistant);
            $("#messages").scrollTop = $("#messages").scrollHeight;
          }
        }
      }
      const elapsed = doneMeta?.responseMs ?? Math.round(performance.now() - started);
      state.currentMessages.push({ role: "assistant", content: assistant, responseTokens: responseTokens || Math.ceil(assistant.length / 4), responseMs: elapsed, createdAt: new Date().toISOString() });
      $("#liveTokens").textContent = String(responseTokens || Math.ceil(assistant.length / 4));
      $("#responseTime").textContent = formatDuration(elapsed);
      $("#chatMeta").textContent = `${responseTokens || Math.ceil(assistant.length / 4)} tokens · ${formatDuration(elapsed)}`;
      renderMessages();
      if (state.tts.autoSpeak && assistant.trim()) synthesizeAndPlay(assistant);
      await loadConversations();
    } catch (error) {
      if (error.name === "AbortError") toast("Generation stopped");
      else {
        toast("Chat failed", error.message);
        liveText.textContent = `Request failed: ${error.message}`;
        $("#chatMeta").textContent = "Generation failed";
      }
    } finally {
      clearInterval(timer);
      state.abortController = null;
      $("#stopBtn").disabled = true;
    }
  }

  async function createConversation() {
    const model = $("#modelSelect").value || "";
    const conversation = await api("/conversations", { method: "POST", body: JSON.stringify({ title: "New conversation", model }) });
    state.currentConversationId = conversation.id;
    state.currentMessages = [];
    $("#chatTitle").textContent = "New conversation";
    $("#chatMeta").textContent = "Ready";
    renderMessages();
    navigate("chat");
    await loadConversations();
    $("#promptInput").focus();
  }

  async function exportConversation() {
    if (!state.currentConversationId) return toast("Nothing to export", "Start or select a conversation first.");
    const data = await api(`/conversations/${encodeURIComponent(state.currentConversationId)}`);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `conversation-${state.currentConversationId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function rankConfidence(messageIndex) {
    const answer = state.currentMessages[messageIndex]?.content;
    if (!answer) return;
    const question = [...state.currentMessages.slice(0, messageIndex)].reverse().find((message) => message.role === "user")?.content || "Evaluate this answer";
    const model = $("#modelSelect").value;
    if (!model) return toast("No model selected");
    showModal("Confidence review", "Model self-assessment", '<div class="modal-loading">Evaluating the answer...</div>');
    try {
      const result = await api("/reviews/confidence", { method: "POST", body: JSON.stringify({ model, question, answer }) }, 20000);
      $("#modalBody").innerHTML = `<div class="confidence-score"><strong>${Number(result.score || 0).toFixed(1)}</strong><span>/ 10</span></div><p>${escapeHtml(result.rationale || "")}</p><div class="stack">${(result.uncertainties || []).map((item) => `<div class="notice">${escapeHtml(item)}</div>`).join("")}</div>`;
    } catch (error) {
      $("#modalBody").innerHTML = `<div class="notice">${escapeHtml(error.message)}</div>`;
    }
  }

  async function loadWorkspace(path = "") {
    try {
      const items = await api(`/workspace?path=${encodeURIComponent(path)}`);
      renderFileTree(items, path);
    } catch (error) {
      $("#fileTree").innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    }
  }

  function renderFileTree(items, basePath) {
    const tree = $("#fileTree");
    tree.innerHTML = (items || []).map((item) => `<button class="file-item" data-file-path="${escapeHtml(item.path)}" data-file-type="${item.type}" type="button"><span>${item.type === "directory" ? "Folder" : "File"} · ${escapeHtml(item.name)}</span><span>${item.type === "file" ? formatBytes(item.bytes) : "Open"}</span></button>`).join("") || '<div class="empty-state">Workspace is empty.</div>';
    $$('[data-file-path]', tree).forEach((button) => button.addEventListener("click", () => button.dataset.fileType === "directory" ? loadWorkspace(button.dataset.filePath) : openFile(button.dataset.filePath)));
    if (basePath) tree.insertAdjacentHTML("afterbegin", `<button class="file-item" id="workspaceRootBtn" type="button"><span>Workspace root</span><span>Back</span></button>`);
    $("#workspaceRootBtn")?.addEventListener("click", () => loadWorkspace(""));
  }

  async function openFile(path) {
    const file = await api(`/workspace/file?path=${encodeURIComponent(path)}`);
    state.currentFile = path;
    $("#editorPath").textContent = path;
    $("#editorMeta").textContent = `${formatBytes(file.bytes)} · ${new Date(file.modifiedAt).toLocaleString()}`;
    $("#codeEditor").value = file.content;
    $("#saveFileBtn").disabled = false;
    renderSyntaxPreview();
  }

  function renderSyntaxPreview() {
    $("#codePreview code").innerHTML = syntaxHighlight($("#codeEditor").value);
  }

  async function workspaceSearch() {
    const query = $("#workspaceSearch").value.trim();
    if (!query) return;
    const results = await api(`/workspace/search?q=${encodeURIComponent(query)}`);
    showModal("Workspace search", `${results.length} matches`, results.length ? `<div class="stack">${results.map((item) => `<button class="file-item search-result" data-search-file="${escapeHtml(item.path)}" type="button"><span>${escapeHtml(item.path)}:${item.line}</span><span>${escapeHtml(item.text)}</span></button>`).join("")}</div>` : '<div class="empty-state">No matches.</div>');
    $$('[data-search-file]', $("#modalBody")).forEach((button) => button.addEventListener("click", async () => { $("#modal").close(); await openFile(button.dataset.searchFile); }));
  }

  function showModal(title, subtitle = "", bodyHtml = "", actions = []) {
    $("#modalTitle").textContent = title;
    $("#modalSubtitle").textContent = subtitle;
    $("#modalBody").innerHTML = bodyHtml;
    $("#modalActions").innerHTML = actions.map((action) => `<button class="${action.className || "primary"}" data-modal-action="${action.id}" type="button">${escapeHtml(action.label)}</button>`).join("");
    $("#modal").showModal();
  }

  function promptForPath(kind) {
    showModal(kind === "file" ? "Create file" : "Create folder", "Workspace paths only", `<label>Path<input id="modalPathInput" placeholder="${kind === "file" ? "src/new-file.ts" : "src/new-folder"}"></label>`, [{ id: `create-${kind}`, label: `Create ${kind}` }]);
  }

  async function loadResourceView(type) {
    const [title, description, titlePlaceholder, bodyPlaceholder] = resourceCopy[type];
    const section = $(`.resource-view[data-resource="${type}"]`);
    if (!section) return;
    section.innerHTML = `<div class="resource-shell"><article class="panel"><div class="panel-head"><div><h3>${title}</h3><p>${description}</p></div></div><div class="resource-list" id="resourceList-${type}"><div class="empty-state">Loading...</div></div></article><aside class="panel"><div class="panel-head"><div><h3>New entry</h3><p>Stored locally in SQLite</p></div></div><div class="stack"><label>Title<input id="resourceTitle-${type}" placeholder="${titlePlaceholder}"></label><label>Details<textarea id="resourceBody-${type}" rows="12" placeholder="${bodyPlaceholder}"></textarea></label><button class="primary" data-create-resource="${type}" type="button">Save entry</button></div></aside></div>`;
    section.querySelector(`[data-create-resource="${type}"]`).addEventListener("click", () => createResource(type));
    const items = await api(`/resources/${encodeURIComponent(type)}`);
    state.resources[type] = items;
    renderResourceList(type, items);
  }

  function renderResourceList(type, items) {
    const target = $(`#resourceList-${type}`);
    if (!target) return;
    target.innerHTML = items.length ? items.map((item) => `<article class="resource-card"><h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(item.body)}</p><div class="meta"><span>${new Date(item.updatedAt).toLocaleString()}</span><span>${escapeHtml(item.status)}</span></div><div class="actions"><button class="ghost" data-delete-resource="${item.id}" type="button">Delete</button></div></article>`).join("") : '<div class="empty-state">No entries yet.</div>';
    $$('[data-delete-resource]', target).forEach((button) => button.addEventListener("click", async () => {
      if (!confirm("Delete this entry?")) return;
      await api(`/resources/${encodeURIComponent(type)}/${encodeURIComponent(button.dataset.deleteResource)}`, { method: "DELETE" });
      await loadResourceView(type);
    }));
  }

  async function createResource(type) {
    const title = $(`#resourceTitle-${type}`).value.trim();
    const body = $(`#resourceBody-${type}`).value.trim();
    if (!title) return toast("Title required");
    await api(`/resources/${encodeURIComponent(type)}`, { method: "POST", body: JSON.stringify({ title, body, status: "active" }) });
    toast("Entry saved");
    await loadResourceView(type);
  }

  async function loadSystemSection() {
    try {
      const [system, database, commands] = await Promise.all([api("/system"), api("/database"), api("/commands")]);
      renderSystemTable(system);
      renderDatabaseTable(database);
      $("#commandList").innerHTML = commands.map((command) => `<div class="command-row"><div><strong>${escapeHtml(command.label)}</strong><span>${escapeHtml([command.command, ...(command.args || [])].join(" "))}</span></div><button class="secondary" data-command-id="${command.id}" type="button">Run</button></div>`).join("");
      $$('[data-command-id]', $("#commandList")).forEach((button) => button.addEventListener("click", () => runCommand(button.dataset.commandId)));
    } catch (error) {
      toast("System data failed", error.message);
    }
  }

  async function openToolPermissionsModal() {
    showModal("Tool permissions", "Local capability policies", '<div class="modal-loading">Loading tool permissions...</div>');
    try {
      const tools = await api("/tools");
      $("#modalBody").innerHTML = `<div class="tool-permissions modal-tool-permissions">${tools.map((tool) => `<div class="tool-row"><div><strong>${escapeHtml(tool.id)}</strong><span>Choose how this local capability is handled.</span></div><select class="select permission-select" data-tool-id="${escapeHtml(tool.id)}"><option value="allow" ${tool.permission === "allow" ? "selected" : ""}>Allow</option><option value="ask" ${tool.permission === "ask" ? "selected" : ""}>Ask first</option><option value="deny" ${tool.permission === "deny" ? "selected" : ""}>Deny</option></select></div>`).join("")}</div>`;
    } catch (error) {
      $("#modalBody").innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    }
  }

  function renderSystemTable(system) {
    const usedPercent = system.memory.totalBytes ? Math.round((system.memory.usedBytes / system.memory.totalBytes) * 100) : 0;
    const rows = [
      ["Operating system", `${system.platform} ${system.release}`, system.arch],
      ["Host", system.hostname, `Uptime ${formatUptime(system.uptimeSeconds)}`],
      ["Processor", `${system.cpu.cores} cores`, system.cpu.model],
      ["System memory", `${formatBytes(system.memory.usedBytes)} used`, `${formatBytes(system.memory.totalBytes)} total · ${usedPercent}%`],
      ["Process memory", formatBytes(system.memory.processRssBytes), `Heap ${formatBytes(system.memory.processHeapUsedBytes)}`],
      ["Runtime", `${system.runtime.name} ${system.runtime.version}`, `PID ${system.runtime.pid}`],
      ["Load average", (system.cpu.loadAverage || []).map((value) => Number(value).toFixed(2)).join(" / "), "1m / 5m / 15m"],
      ["Updated", new Date(system.timestamp).toLocaleString(), "Live local telemetry"],
    ];
    $("#systemTableBody").innerHTML = rows.map(([metric, value, detail]) => `<tr><td>${escapeHtml(metric)}</td><td><strong>${escapeHtml(value)}</strong></td><td>${escapeHtml(detail)}</td></tr>`).join("");
  }

  function renderDatabaseTable(database) {
    const rows = [
      ["Engine", database.engine],
      ["Filename", database.filename],
      ["Path", database.path],
      ["Size", formatBytes(database.bytes)],
      ["Journal mode", String(database.journalMode).toUpperCase()],
      ["Foreign keys", database.foreignKeys ? "Enabled" : "Disabled"],
      ["Page count", String(database.pageCount)],
      ["Page size", formatBytes(database.pageSize)],
    ];
    $("#databaseTableBody").innerHTML = rows.map(([property, value]) => `<tr><td>${escapeHtml(property)}</td><td><strong>${escapeHtml(value)}</strong></td></tr>`).join("");
  }

  async function loadLogs() {
    try {
      state.logs = await api("/logs?limit=500");
      renderLogs();
    } catch (error) {
      toast("Log load failed", error.message);
    }
  }

  function renderLogs() {
    const query = $("#logSearch").value.trim().toLowerCase();
    const level = $("#logLevel").value;
    const rows = state.logs.filter((log) => (!level || log.level === level) && (!query || JSON.stringify(log).toLowerCase().includes(query)));
    $("#logsTable").innerHTML = rows.length ? rows.slice().reverse().map((log) => `<div class="log-row"><span>${escapeHtml(new Date(log.timestamp).toLocaleString())}</span><span class="level ${escapeHtml(log.level)}">${escapeHtml(log.level)}</span><span>${escapeHtml(log.message)}</span><span>${escapeHtml(log.requestId || "")}</span></div>`).join("") : '<div class="empty-state">No matching logs.</div>';
  }

  async function saveProfile() {
    const payload = {
      name: $("#profileNameInput").value.trim() || "Developer",
      role: $("#profileRoleInput").value.trim(),
      githubUrl: $("#profileGithubInput").value.trim(),
      imageData: state.profile?.imageData || "",
    };
    state.profile = await api("/profile", { method: "PATCH", body: JSON.stringify(payload) });
    applyProfile();
    toast("Profile saved");
  }

  async function saveModelSettings() {
    const profile = $("#profileSelect").value;
    const config = { ...state.generation };
    state.settings = await api("/settings", { method: "PATCH", body: JSON.stringify({ ["model.profile"]: profile, [`generation.${profile}`]: config, ["model.default"]: $("#modelSelect").value }) });
    toast("Model settings saved", "New generations use these values.");
  }

  async function saveAppearance() {
    const values = {
      "appearance.theme": $("#themeSelect").value,
      "appearance.codeTheme": $("#codeThemeSelect").value,
      "appearance.codeFont": $("#codeFontSelect").value,
      "appearance.codeFontSize": state.editorFontSize,
      "appearance.animationSpeed": Number(parseFloat($("#animationValue").textContent) || 1),
    };
    state.settings = await api("/settings", { method: "PATCH", body: JSON.stringify(values) });
    applySettings();
    toast("Appearance saved");
  }

  async function saveNetwork() {
    const values = {
      "network.host": $("#hostInput").value.trim() || "127.0.0.1",
      "network.port": Number($("#portValue").textContent),
      "network.mode": $("#networkModeSelect").value,
      "network.ollamaUrl": $("#ollamaUrlInput").value.trim() || "http://127.0.0.1:11434",
    };
    state.settings = await api("/settings", { method: "PATCH", body: JSON.stringify(values) });
    toast("Network settings saved", "Restart the server to apply host or port changes.");
    setTimeout(checkOllama, 100);
  }

  function adjustGeneration(key, delta) {
    const ranges = { temperature: [0, 2], num_ctx: [2048, 131072], num_predict: [512, 32768] };
    const [min, max] = ranges[key];
    state.generation[key] = Math.max(min, Math.min(max, Number(state.generation[key]) + delta));
    syncGenerationControls();
  }

  function adjustUi(key, delta) {
    if (key === "font") {
      state.editorFontSize = Math.max(10, Math.min(24, state.editorFontSize + delta));
      document.documentElement.style.setProperty("--code-size", `${state.editorFontSize}px`);
      $("#fontSizeValue").textContent = `${state.editorFontSize}px`;
      $("#editorFontLabel").textContent = `${state.editorFontSize}px`;
    } else if (key === "animation") {
      const current = Number(parseFloat($("#animationValue").textContent) || 1);
      const next = Math.max(0, Math.min(2, current + delta));
      $("#animationValue").textContent = `${next.toFixed(1)}x`;
      document.documentElement.style.setProperty("--motion", String(next));
    }
  }

  function adjustPort(direction) {
    const current = Number($("#portValue").textContent) || 9367;
    $("#portValue").textContent = String(Math.max(1024, Math.min(65535, current + direction)));
  }

  function changeEditorFont(delta) {
    state.editorFontSize = Math.max(10, Math.min(24, state.editorFontSize + delta));
    document.documentElement.style.setProperty("--code-size", `${state.editorFontSize}px`);
    $("#editorFontLabel").textContent = `${state.editorFontSize}px`;
    $("#fontSizeValue").textContent = `${state.editorFontSize}px`;
  }

  function handleProfileImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) return toast("Image too large", "Choose an image under 1.5 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      state.profile = { ...(state.profile || {}), imageData: String(reader.result) };
      $("#settingsProfileImage").src = String(reader.result);
      $("#profileImage").src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function databaseAction(action) {
    try {
      const result = await api(`/database/${action}`, { method: "POST" }, 15000);
      if (action === "backup") toast("Backup created", result.path);
      else toast(`Database ${action} complete`);
      renderDatabaseTable(action === "backup" ? await api("/database") : result);
    } catch (error) {
      toast("Database action failed", error.message);
    }
  }

  async function runCommand(id) {
    $("#commandOutput").textContent = `Running ${id}...`;
    try {
      const result = await api(`/commands/${encodeURIComponent(id)}/run`, { method: "POST" }, 17000);
      $("#commandOutput").textContent = `$ ${id}\n\n${result.stdout || ""}${result.stderr ? `\n${result.stderr}` : ""}\n\nexit=${result.exitCode} · ${result.durationMs} ms`;
    } catch (error) {
      $("#commandOutput").textContent = error.message;
    }
  }

  function openCommandPalette() {
    const actions = Object.entries(pageMeta).map(([id, [title]]) => `<button class="file-item palette-item" data-palette-view="${id}" type="button"><span>${title}</span><span>Open</span></button>`).join("");
    showModal("Command palette", "Ctrl K", `<div class="stack">${actions}</div>`);
    $$('[data-palette-view]', $("#modalBody")).forEach((button) => button.addEventListener("click", () => { $("#modal").close(); navigate(button.dataset.paletteView); }));
  }

  async function handleModalAction(event) {
    const button = event.target.closest("[data-modal-action]");
    if (!button) return;
    const action = button.dataset.modalAction;
    if (action === "create-file") {
      const path = $("#modalPathInput").value.trim();
      if (!path) return;
      await api("/workspace/file", { method: "PUT", body: JSON.stringify({ path, content: "" }) });
      $("#modal").close();
      await loadWorkspace();
      await openFile(path);
      toast("File created", path);
    }
    if (action === "create-folder") {
      const path = $("#modalPathInput").value.trim();
      if (!path) return;
      await api("/workspace/folder", { method: "POST", body: JSON.stringify({ path }) });
      $("#modal").close();
      await loadWorkspace();
      toast("Folder created", path);
    }
  }

  async function checkOllama() {
    try {
      const result = await api("/ollama/status", {}, 3000);
      applyOllamaStatus(result);
      return result;
    } catch {
      applyOllamaStatus({ online: false });
      return { online: false };
    }
  }

  function bindEvents() {
    $$(".nav-item").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.view)));
    $("#sidebarCloseBtn").addEventListener("click", () => setSidebar(true));
    $("#sidebarOpenBtn").addEventListener("click", () => setSidebar(false));
    $("#newChatBtn").addEventListener("click", createConversation);
    $("#conversationsBtn").addEventListener("click", openConversationsModal);
    $("#voiceSettingsBtn").addEventListener("click", openVoiceSettingsModal);
    $("#chatVoiceBtn").addEventListener("click", openVoiceSettingsModal);
    $("#welcomeForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const prompt = $("#welcomePrompt").value.trim();
      if (!prompt) return;
      navigate("chat");
      $("#welcomePrompt").value = "";
      await sendChat(null, prompt);
    });
    $("#chatForm").addEventListener("submit", sendChat);
    $("#stopBtn").addEventListener("click", () => state.abortController?.abort());
    $("#clearChatBtn").addEventListener("click", () => { state.currentMessages = []; renderMessages(); $("#chatMeta").textContent = "View cleared"; });
    $("#exportChatBtn").addEventListener("click", exportConversation);
    $("#attachContextBtn").addEventListener("click", () => {
      if (!state.currentFile) return toast("No workspace file selected", "Open a file in Workspace first.");
      const snippet = $("#codeEditor").value;
      $("#promptInput").value += `${$("#promptInput").value ? "\n\n" : ""}File: ${state.currentFile}\n\n\`\`\`\n${snippet}\n\`\`\``;
      toast("Workspace file attached", state.currentFile);
    });
    $("#modelSelect").addEventListener("change", () => { $("#welcomeModelLabel").textContent = $("#modelSelect").value || "Local model"; });
    $("#workspaceSearchBtn").addEventListener("click", workspaceSearch);
    $("#workspaceSearch").addEventListener("keydown", (event) => { if (event.key === "Enter") workspaceSearch(); });
    $("#newFileBtn").addEventListener("click", () => promptForPath("file"));
    $("#newFolderBtn").addEventListener("click", () => promptForPath("folder"));
    $("#codeEditor").addEventListener("input", renderSyntaxPreview);
    $("#saveFileBtn").addEventListener("click", async () => {
      if (!state.currentFile) return;
      await api("/workspace/file", { method: "PUT", body: JSON.stringify({ path: state.currentFile, content: $("#codeEditor").value }) });
      toast("File saved", state.currentFile);
    });
    $("#decreaseEditorFont").addEventListener("click", () => changeEditorFont(-1));
    $("#increaseEditorFont").addEventListener("click", () => changeEditorFont(1));
    $("#refreshSystemBtn").addEventListener("click", loadSystemSection);
    $("#refreshLogsBtn").addEventListener("click", loadLogs);
    $("#clearLogsBtn").addEventListener("click", async () => { if (confirm("Clear application logs?")) { await api("/logs", { method: "DELETE" }); await loadLogs(); } });
    $("#logSearch").addEventListener("input", renderLogs);
    $("#logLevel").addEventListener("change", renderLogs);
    $("#saveProfileBtn").addEventListener("click", saveProfile);
    $("#changeImageBtn").addEventListener("click", () => $("#imageInput").click());
    $("#imageInput").addEventListener("change", handleProfileImage);
    $("#profileBtn").addEventListener("click", () => navigate("settings"));
    $("#saveModelSettingsBtn").addEventListener("click", saveModelSettings);
    $("#saveAppearanceBtn").addEventListener("click", saveAppearance);
    $("#saveNetworkBtn").addEventListener("click", saveNetwork);
    $("#profileSelect").addEventListener("change", () => { state.generation = { ...state.generation, ...profileSettings($("#profileSelect").value) }; syncGenerationControls(); });
    $("#temperatureRange").addEventListener("input", (event) => { state.generation.temperature = Number(event.target.value); syncGenerationControls(); });
    $("#contextRange").addEventListener("input", (event) => { state.generation.num_ctx = Number(event.target.value); syncGenerationControls(); });
    $("#predictRange").addEventListener("input", (event) => { state.generation.num_predict = Number(event.target.value); syncGenerationControls(); });
    $$('[data-step]').forEach((button) => button.addEventListener("click", () => adjustGeneration(button.dataset.step, Number(button.dataset.delta))));
    $$('[data-ui-step]').forEach((button) => button.addEventListener("click", () => adjustUi(button.dataset.uiStep, Number(button.dataset.delta))));
    $("#portMinus").addEventListener("click", () => adjustPort(-1));
    $("#portPlus").addEventListener("click", () => adjustPort(1));
    $("#themeSelect").addEventListener("change", (event) => { document.documentElement.dataset.theme = event.target.value; });
    $("#codeThemeSelect").addEventListener("change", (event) => { document.documentElement.dataset.codeTheme = event.target.value; });
    $("#codeFontSelect").addEventListener("change", (event) => { document.documentElement.style.setProperty("--code-font", event.target.value); });
    $("#dbOptimizeBtn").addEventListener("click", () => databaseAction("optimize"));
    $("#dbBackupBtn").addEventListener("click", () => databaseAction("backup"));
    $("#dbVacuumBtn").addEventListener("click", () => { if (confirm("Vacuum rewrites the SQLite file. Continue?")) databaseAction("vacuum"); });
    $("#resetStudioBtn").addEventListener("click", async () => {
      if (!confirm("Reset local studio data? Workspace files will be preserved.")) return;
      if (prompt("Type RESET to confirm.") !== "RESET") return toast("Reset cancelled");
      await api("/database/reset", { method: "POST" }, 12000);
      toast("Studio data reset", "Reloading defaults.");
      setTimeout(() => location.reload(), 600);
    });
    $("#toolPermissionsBtn").addEventListener("click", openToolPermissionsModal);
    $("#modalBody").addEventListener("change", async (event) => {
      const select = event.target.closest("[data-tool-id]");
      if (!select) return;
      await api(`/tools/${encodeURIComponent(select.dataset.toolId)}`, { method: "PATCH", body: JSON.stringify({ permission: select.value }) });
      toast("Tool permission updated", `${select.dataset.toolId}: ${select.value}`);
    });
    $("#commandPaletteBtn").addEventListener("click", openCommandPalette);
    $("#modalActions").addEventListener("click", handleModalAction);
    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openCommandPalette(); }
    });
  }

  async function init() {
    setSidebar(state.sidebarCollapsed);
    bindEvents();
    renderMessages();
    updateClock();
    setInterval(updateClock, 30_000);

    // No startup loader: the usable interface is already painted.
    try {
      const bootstrap = await api("/bootstrap", {}, 3500);
      state.profile = bootstrap.profile;
      state.settings = bootstrap.settings;
      applyProfile();
      applySettings();
      applyOllamaStatus(bootstrap.ollama);
    } catch {
      applyOllamaStatus({ online: false });
    }

    Promise.allSettled([loadModels(), loadConversations(), checkOllama(), loadTtsStatus()]);
  }

  init();
})();
