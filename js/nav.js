const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function initNav() {
  const gsap = window.gsap;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const box = $(".nb");
  const toggle = $(".mn");
  if (box && toggle) {
    toggle.addEventListener("click", () => {
      const open = box.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
    });

    $$(".nb nav a").forEach((link) =>
      link.addEventListener("click", () => {
        box.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Buka menu");
      })
    );
  }

  const links = $$(".nb nav a");
  const pill = $(".nb .pill");
  const nav = $(".nb nav");
  if (!pill || !nav || links.length === 0) return;

  let active = null;

  const move = (link) => {
    if (!link || !gsap || getComputedStyle(nav).display === "none") return;
    gsap.to(pill, {
      x: link.offsetLeft,
      width: link.offsetWidth,
      opacity: 1,
      duration: reduceMotion ? 0 : 0.5,
      ease: "expo.out",
    });
  };

  const hide = () => {
    if (gsap) gsap.to(pill, { opacity: 0, duration: reduceMotion ? 0 : 0.2 });
  };

  const setActive = (link) => {
    active = link || null;
    links.forEach((item) => item.classList.toggle("on", item === active));
    active ? move(active) : hide();
  };

  links.forEach((link) => link.addEventListener("mouseenter", () => move(link)));
  nav.addEventListener("mouseleave", () => (active ? move(active) : hide()));

  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const match = links.find((link) => link.hash === "#" + entry.target.dataset.s);
        setActive(match);
      }),
    { rootMargin: "-35% 0px -55% 0px" }
  );

  ["layanan", "karya", "proses", "tentang"].forEach((id) => {
    const anchor = document.getElementById(id);
    const section = anchor && anchor.closest(".w");
    if (!section) return;
    section.dataset.s = id;
    observer.observe(section);
  });
}
