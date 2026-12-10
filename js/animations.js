const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const clean = (targets) =>
  (targets instanceof Element ? [targets] : [...(targets || [])]).filter(Boolean);

function initHero(gsap) {
  const heading = $(".hero__text-2");
  if (!heading) return;

  heading.innerHTML = heading.innerHTML
    .split("<br>")
    .map((line) => `<span class="ln"><span>${line}</span></span>`)
    .join("");

  const underline = $("em", heading);
  if (underline) underline.insertAdjacentHTML("beforeend", "<i></i>");

  const copy = [...heading.parentElement.children].filter((el) => el !== heading);
  const blob = $(".hero__abs-8");
  const dashboard = $(".hero__abs-9");
  const panel = $(".hero__abs-29");
  const badgeOne = $(".hero__flex-52");
  const badgeTwo = $(".hero__flex-54");

  const bars = dashboard ? $$(".hero__bar", dashboard) : [];
  const line = dashboard ? $$("svg path", dashboard)[1] : null;
  if (line) {
    line.setAttribute("pathLength", 1);
    line.style.strokeDasharray = 1;
  }

  const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });

  timeline.fromTo(
    "h1 .ln > span",
    { yPercent: 110 },
    { yPercent: 0, duration: 0.9, ease: "expo.out", stagger: 0.12 }
  );

  if (underline) {
    timeline.fromTo(
      "h1 em i",
      { scaleX: 0 },
      { scaleX: 1, duration: 0.7 },
      "-=.3"
    );
  }

  if (copy.length) {
    timeline.fromTo(
      copy,
      { y: 20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7, stagger: 0.1 },
      "-=.6"
    );
  }

  if (blob) {
    timeline.fromTo(
      blob,
      { scale: 0.7, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.9 },
      0.2
    );
  }

  const cards = clean([dashboard, panel]);
  if (cards.length) {
    timeline.fromTo(
      cards,
      { y: 50, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.9, stagger: 0.12 },
      0.3
    );
  }

  if (bars.length) {
    timeline.fromTo(
      bars,
      { scaleY: 0, transformOrigin: "50% 100%" },
      { scaleY: 1, duration: 0.7, stagger: 0.1 },
      0.9
    );
  }

  if (line) {
    timeline.fromTo(
      line,
      { strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: 1, ease: "power2.inOut" },
      1
    );
  }

  const badges = clean([badgeOne, badgeTwo]);
  if (badges.length) {
    timeline.fromTo(
      badges,
      { scale: 0.5, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.2)", stagger: 0.15 },
      1.1
    );

    timeline.add(() => {
      if (badgeOne) {
        gsap.to(badgeOne, {
          y: -8,
          duration: 2.2,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
        });
      }
      if (badgeTwo) {
        gsap.to(badgeTwo, {
          y: 8,
          duration: 2.6,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
        });
      }
    });
  }
}

function initSectionReveals(gsap) {
  const reveal = (targets, trigger, vars = {}) => {
    const elements = clean(targets);
    if (!elements.length || !trigger) return;
    gsap.from(elements, {
      y: 32,
      opacity: 0,
      duration: 0.8,
      ease: "power3.out",
      stagger: 0.1,
      ...vars,
      scrollTrigger: { trigger, start: "top 85%", once: true },
    });
  };

  $$("h2").forEach((heading) => reveal([heading], heading));

  const highlights = $(".highlights-wrap");
  if (highlights && highlights.firstElementChild) {
    reveal(highlights.firstElementChild.children, highlights);
  }

  const services = $(".services__grid");
  if (services) reveal(services.children, services);

  const works = $(".works__grid");
  if (works) reveal(works.children, works);

  const process = $(".process__steps");
  if (process) {
    process.insertAdjacentHTML("beforebegin", '<div class="prog"><i></i></div>');
    reveal(process.children, process, { stagger: 0.14 });
    gsap.fromTo(
      ".prog i",
      { scaleX: 0 },
      {
        scaleX: 1,
        ease: "none",
        scrollTrigger: {
          trigger: process,
          start: "top 75%",
          end: "bottom 60%",
          scrub: 0.6,
        },
      }
    );
  }

  const about = $(".about__grid");
  if (about) {
    const columns = [...about.children];
    if (columns[0]) reveal(columns[0].children, about);
    if (columns[1]) reveal(columns[1].children, about, { x: 40, y: 0 });
  }

  const stats = $(".about__stats");
  if (stats) {
    reveal(stats.children, stats, {
      scale: 0.8,
      y: 0,
      stagger: 0.15,
      ease: "back.out(2)",
    });
  }

  const questions = $$(".q");
  if (questions.length) {
    reveal(questions, questions[0]);
    const faqCta = $(".faq__cta");
    if (faqCta) reveal(faqCta, questions[0]);
  }

  const cta = $(".cta .w");
  if (cta) reveal(cta.children, cta);

  const wordmark = $(".footer__wordmark");
  if (wordmark) reveal(wordmark, $("footer"), { y: 60 });
}

function initMagneticButtons(gsap) {
  $$("a.b").forEach((button) => {
    const moveX = gsap.quickTo(button, "x", { duration: 0.5, ease: "power3" });
    const moveY = gsap.quickTo(button, "y", { duration: 0.5, ease: "power3" });

    button.addEventListener("mousemove", (event) => {
      const rect = button.getBoundingClientRect();
      moveX((event.clientX - rect.left - rect.width / 2) * 0.18);
      moveY((event.clientY - rect.top - rect.height / 2) * 0.28);
    });

    button.addEventListener("mouseleave", () => {
      moveX(0);
      moveY(0);
    });
  });
}

export function initAnimations() {
  const gsap = window.gsap;
  if (!gsap) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return;

  const ScrollTrigger = window.ScrollTrigger;
  if (ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  initHero(gsap);
  if (ScrollTrigger) initSectionReveals(gsap);
  initMagneticButtons(gsap);
}
