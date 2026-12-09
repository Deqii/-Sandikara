const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const RULES = {
  name: (value) => value.length >= 2 || "Nama minimal 2 karakter.",
  contact: (value) =>
    value.length >= 3 || "Isi email atau nomor WhatsApp yang bisa dihubungi.",
  service: (value) => value.length > 0 || "Pilih jenis layanan.",
  summary: (value) =>
    value.length >= 10 || "Ceritakan kebutuhan Anda minimal 10 karakter.",
};

let activeModal = null;
let lastFocused = null;

const isVisible = (element) => element.getClientRects().length > 0;

function getFocusable(modal) {
  return $$(FOCUSABLE, modal).filter(isVisible);
}

function setFieldError(form, name, message) {
  const field = form.elements[name];
  const error = form.querySelector(`[data-error-for="${name}"]`);
  if (error) error.textContent = message || "";
  if (!field) return;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
}

function clearFormState(form) {
  Object.keys(RULES).forEach((name) => setFieldError(form, name, ""));
  const status = form.querySelector("[data-form-status]");
  if (status) {
    status.textContent = "";
    status.removeAttribute("data-state");
  }
}

function resetConsultForm(modal) {
  const form = modal.querySelector("#consult-form");
  if (!form) return;
  const success = modal.querySelector("[data-form-success]");
  if (success && !success.hidden) {
    form.reset();
    form.hidden = false;
    success.hidden = true;
  }
  clearFormState(form);
  const submit = form.querySelector("[data-submit]");
  if (submit) {
    submit.disabled = false;
    if (submit.dataset.label) submit.textContent = submit.dataset.label;
  }
}

function resetIfNeeded(modal) {
  if (modal.id === "consult-modal") resetConsultForm(modal);
}

function openModal(modal) {
  if (!modal) return;
  if (activeModal && activeModal !== modal) closeModal(activeModal, false);

  lastFocused = document.activeElement;
  resetIfNeeded(modal);

  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  activeModal = modal;

  const target = modal.querySelector("[data-autofocus]") || getFocusable(modal)[0];
  if (target) target.focus();
}

function closeModal(modal, restoreFocus = true) {
  if (!modal) return;
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  if (activeModal === modal) activeModal = null;
  if (!activeModal) document.body.classList.remove("modal-open");

  if (restoreFocus && lastFocused && typeof lastFocused.focus === "function") {
    lastFocused.focus();
    lastFocused = null;
  }
}

function trapFocus(event) {
  if (!activeModal || event.key !== "Tab") return;
  const items = getFocusable(activeModal);
  if (items.length === 0) {
    event.preventDefault();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function setupConsultForm() {
  const form = $("#consult-form");
  if (!form) return;
  const modal = form.closest(".modal");
  const submit = form.querySelector("[data-submit]");
  const status = form.querySelector("[data-form-status]");
  const success = modal ? modal.querySelector("[data-form-success]") : null;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormState(form);

    const values = {
      name: form.elements.name.value.trim(),
      contact: form.elements.contact.value.trim(),
      service: form.elements.service.value.trim(),
      budget: form.elements.budget.value.trim(),
      summary: form.elements.summary.value.trim(),
    };

    let firstInvalid = null;
    Object.entries(RULES).forEach(([name, rule]) => {
      const result = rule(values[name]);
      if (result === true) return;
      setFieldError(form, name, result);
      if (!firstInvalid) firstInvalid = form.elements[name];
    });

    if (firstInvalid) {
      firstInvalid.focus();
      if (status) {
        status.textContent = "Periksa kembali isian yang ditandai.";
        status.dataset.state = "error";
      }
      return;
    }

    const label = submit ? submit.textContent : "";
    if (submit) {
      submit.dataset.label = label;
      submit.disabled = true;
      submit.textContent = "Mengirim…";
    }
    if (status) {
      status.textContent = "Mengirim permintaan konsultasi…";
      status.dataset.state = "loading";
    }

    try {
      const response = await fetch("/api/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.ok) {
        if (data.errors) {
          Object.entries(data.errors).forEach(([name, message]) =>
            setFieldError(form, name, message)
          );
        }
        throw new Error(
          data.message || "Gagal mengirim permintaan. Silakan coba lagi."
        );
      }

      form.hidden = true;
      if (status) {
        status.textContent = "";
        status.removeAttribute("data-state");
      }
      if (success) {
        success.hidden = false;
        const message = success.querySelector("[data-success-message]");
        if (message && data.message) message.textContent = data.message;
        const closeButton = success.querySelector("[data-modal-close]");
        if (closeButton) closeButton.focus();
      }
    } catch (error) {
      if (status) {
        status.textContent =
          error.message || "Terjadi kesalahan. Silakan coba lagi.";
        status.dataset.state = "error";
      }
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.textContent = label;
      }
    }
  });
}

export function initModal() {
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-modal]");
    if (trigger) {
      event.preventDefault();
      openModal($("#" + trigger.dataset.modal + "-modal"));
      return;
    }

    const closer = event.target.closest("[data-modal-close], [data-modal-backdrop]");
    if (closer) {
      event.preventDefault();
      closeModal(closer.closest(".modal"));
    }
  });

  document.addEventListener("keydown", (event) => {
    if (!activeModal) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeModal(activeModal);
      return;
    }
    trapFocus(event);
  });

  setupConsultForm();
}
