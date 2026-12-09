const STORAGE_KEY = "sandikara.chat.messages";

const GREETING =
  "Halo! Saya asisten Sandikara. Kami bantu wujudkan website, aplikasi web, maupun aplikasi mobile. Kebutuhan Anda lebih ke arah mana: web, mobile, atau keduanya?";

const QUICK_REPLIES = ["Web", "Mobile", "Keduanya"];

const ERROR_TEXT =
  'Maaf, asisten sedang tidak dapat dihubungi. Silakan gunakan "Langsung isi form" agar tim kami bisa menghubungi Anda.';

export function formatTranscript(messages) {
  if (!Array.isArray(messages)) return "";
  return messages
    .filter((message) => message && message.content)
    .map(
      (message) =>
        `${message.role === "user" ? "Pengunjung" : "Asisten"}: ${message.content}`
    )
    .join("\n");
}

export function inferService(messages) {
  if (!Array.isArray(messages)) return "";
  const text = messages
    .filter((message) => message && message.role === "user")
    .map((message) => message.content)
    .join(" ")
    .toLowerCase();
  if (!text) return "";

  const web = /web|website|situs/.test(text);
  const mobile = /mobile|android|ios/.test(text);

  if (web && mobile) return "Lainnya";
  if (mobile) return "Aplikasi mobile";
  if (web) return "Website";
  return "";
}

function readHistory() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (message) =>
        message &&
        (message.role === "user" || message.role === "model") &&
        typeof message.content === "string"
    );
  } catch {
    return [];
  }
}

function saveHistory(messages) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch {
    /* storage unavailable: keep in-memory history only */
  }
}

export function fetchWithTimeout(url, options = {}, timeoutMs = 20000, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetchImpl(url, { ...options, signal: controller.signal }).finally(() =>
    clearTimeout(timer)
  );
}

export function initChatbot() {
  const chat = document.querySelector("#chat");
  const fab = document.querySelector("#fab");
  const closeButton = document.querySelector("#chat-close");
  const messagesEl = document.querySelector("#chat-messages");
  const form = document.querySelector("#chat-form");
  const input = document.querySelector("#chat-input");

  if (!chat || !fab || !messagesEl || !form || !input) return;

  const history = readHistory();
  let typing = null;
  let submitting = false;

  const scrollToBottom = () => {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  };

  const appendBubble = (role, content, variant) => {
    const bubble = document.createElement("div");
    let modifier = "chat__message--bot";
    if (variant === "error") modifier = "chat__message--error";
    else if (role === "user") modifier = "chat__message--user";
    bubble.className = `chat__message ${modifier}`;
    bubble.textContent = content;
    messagesEl.appendChild(bubble);
    scrollToBottom();
    return bubble;
  };

  const persist = () => saveHistory(history);

  const removeChips = () => {
    const chips = messagesEl.querySelector(".chat__chips");
    if (chips) chips.remove();
  };

  const showChips = () => {
    removeChips();
    const row = document.createElement("div");
    row.className = "chat__chips";
    QUICK_REPLIES.forEach((label) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "c chat__chip";
      button.textContent = label;
      button.addEventListener("click", () => {
        removeChips();
        sendMessage(label);
      });
      row.appendChild(button);
    });
    messagesEl.appendChild(row);
    scrollToBottom();
  };

  const showTyping = () => {
    if (typing) return;
    typing = document.createElement("div");
    typing.className = "chat__typing";
    typing.setAttribute("aria-label", "Mengetik");
    for (let i = 0; i < 3; i += 1) typing.appendChild(document.createElement("i"));
    messagesEl.appendChild(typing);
    scrollToBottom();
  };

  const hideTyping = () => {
    if (!typing) return;
    typing.remove();
    typing = null;
  };

  const render = () => {
    messagesEl.replaceChildren();
    if (history.length === 0) {
      appendBubble("model", GREETING);
      showChips();
      return;
    }
    history.forEach((message) => appendBubble(message.role, message.content));
  };

  const requestReply = async () => {
    if (submitting) return;
    submitting = true;
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    showTyping();

    try {
      const response = await fetchWithTimeout("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok || typeof data.reply !== "string") {
        throw new Error(data.message || ERROR_TEXT);
      }
      hideTyping();
      history.push({ role: "model", content: data.reply });
      persist();
      appendBubble("model", data.reply);
    } catch {
      hideTyping();
      appendBubble("model", ERROR_TEXT, "error");
    } finally {
      hideTyping();
      submitting = false;
      if (submit) submit.disabled = false;
    }
  };

  const sendMessage = (text) => {
    const content = typeof text === "string" ? text.trim() : "";
    if (!content) return;
    removeChips();
    history.push({ role: "user", content });
    persist();
    appendBubble("user", content);
    requestReply();
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = input.value;
    if (!value.trim()) return;
    input.value = "";
    sendMessage(value);
  });

  const setOpen = (open) => {
    chat.hidden = !open;
    fab.setAttribute("aria-expanded", String(open));
    if (open) {
      scrollToBottom();
      input.focus();
    }
  };

  fab.addEventListener("click", () => setOpen(chat.hidden));
  if (closeButton) closeButton.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !chat.hidden) setOpen(false);
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("#chat-consult");
    if (!trigger) return;
    const consultForm = document.querySelector("#consult-form");
    if (consultForm) {
      const summary = consultForm.elements.summary;
      if (summary) summary.value = formatTranscript(history);
      const service = consultForm.elements.service;
      const inferred = inferService(history);
      if (service && inferred) service.value = inferred;
    }
    setOpen(false);
  });

  render();
}
