import { config } from "./config.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function initFaq() {
  const gsap = window.gsap;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = $$(".q");
  if (items.length === 0) return;

  items.forEach((item, index) => {
    const answer = $(".qa p", item);
    if (answer && config.faqAnswers[index] !== undefined) {
      answer.textContent = config.faqAnswers[index];
    }

    const button = $(".qh", item);
    const panel = $(".qa", item);
    if (button && panel) {
      const panelId = panel.id || `faq-panel-${index + 1}`;
      panel.id = panelId;
      panel.setAttribute("role", "region");
      button.setAttribute("aria-controls", panelId);
      const buttonId = button.id || `faq-button-${index + 1}`;
      button.id = buttonId;
      panel.setAttribute("aria-labelledby", buttonId);
    }
  });

  const setState = (item, open, animate) => {
    item.classList.toggle("open", open);
    const button = $(".qh", item);
    if (button) button.setAttribute("aria-expanded", String(open));

    const panel = $(".qa", item);
    if (!panel) return;

    if (animate && gsap && !reduceMotion) {
      gsap.to(panel, {
        height: open ? "auto" : 0,
        duration: 0.45,
        ease: "power3.inOut",
      });
    } else if (gsap) {
      gsap.set(panel, { height: open ? "auto" : 0 });
    } else {
      panel.style.height = open ? "auto" : "0px";
    }
  };

  items.forEach((item, index) => {
    const button = $(".qh", item);
    if (!button) return;

    setState(item, index === 0, false);

    button.addEventListener("click", () => {
      const open = !item.classList.contains("open");
      items.forEach((other) => setState(other, other === item && open, true));
    });
  });
}
