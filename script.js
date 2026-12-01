"use strict";

// Add each supplied address using the matching data-link key in index.html.
const linkTargets = {
  // Products: product-163x11l, product-x11l, product-a400-pro, product-32x3b,
  // product-a65k, product-tab-a1-plus, product-rcd-538adgg, product-p682, product-freshin
  // News: news-max163m-pro, news-monitors, news-nxtpaper-70-pro, 4pda
  // Banners: banner-01, banner-02, banner-03, banner-04, banner-05
};

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const gridLayout = window.matchMedia("(min-width: 998px)");

for (const link of document.querySelectorAll("a[data-link]")) {
  const address = linkTargets[link.dataset.link];
  if (address) {
    link.href = address;
    link.removeAttribute("aria-disabled");
  }
}

// Touch feedback also applies to the CTAs awaiting destination URLs.
for (const link of document.querySelectorAll(".category-link, .publish-link")) {
  link.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") link.setAttribute("data-pressed", "");
  });
  const release = () => link.removeAttribute("data-pressed");
  link.addEventListener("pointerup", release);
  link.addEventListener("pointercancel", release);
  link.addEventListener("lostpointercapture", release);
}

function initBanners() {
  const banner = document.querySelector(".banner");
  const viewport = banner.querySelector(".banner-viewport");
  const slides = [...viewport.querySelectorAll(".banner-slide")];
  const indicators = [...banner.querySelectorAll(".banner-indicator")];
  const interval = 4000;
  const fadeDuration = 500;
  let current = 0;
  let fade;
  let timer;
  let started;
  let remaining = interval;
  let mouseOver = false;
  let swipe;
  let ignoreClickUntil = 0;

  function show(index) {
    if (index === current) return;

    fade?.cancel();
    const previous = slides[current];
    const next = slides[index];
    const animate = !reducedMotion.matches;
    current = index;

    for (const slide of slides) {
      slide.hidden = slide !== next && !(animate && slide === previous);
      slide.inert = slide !== next;
      slide.toggleAttribute("data-current", slide === next);
    }

    indicators.forEach((indicator, position) => {
      if (position === index) {
        indicator.setAttribute("aria-current", "true");
      } else {
        indicator.removeAttribute("aria-current");
      }
    });

    if (animate) {
      fade = next.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: fadeDuration,
        easing: "ease-in-out",
      });
      fade.onfinish = () => {
        previous.hidden = true;
        fade = undefined;
      };
    }
  }

  function pauseTimer() {
    if (timer === undefined) return;
    window.clearTimeout(timer);
    timer = undefined;
    remaining = Math.max(0, remaining - (performance.now() - started));
  }

  function scheduleTimer() {
    if (mouseOver || swipe || document.hidden || timer !== undefined) return;
    started = performance.now();
    timer = window.setTimeout(() => {
      timer = undefined;
      remaining = interval;
      show((current + 1) % slides.length);
      scheduleTimer();
    }, remaining);
  }

  function select(index) {
    pauseTimer();
    show(index);
    remaining = interval;
    scheduleTimer();
  }

  indicators.forEach((indicator, index) => {
    indicator.addEventListener("click", () => select(index));
  });

  banner.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") {
      mouseOver = true;
      pauseTimer();
    }
  });

  banner.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") {
      mouseOver = false;
      scheduleTimer();
    }
  });

  viewport.addEventListener("pointerdown", (event) => {
    if (gridLayout.matches || event.pointerType === "mouse" || !event.isPrimary) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    pauseTimer();
  });

  function finishSwipe(event) {
    if (event.pointerId !== swipe?.id) return;
    const x = event.clientX - swipe.x;
    const y = event.clientY - swipe.y;
    swipe = undefined;
    if (event.type === "pointerup" && Math.abs(x) >= 40 && Math.abs(x) > Math.abs(y)) {
      ignoreClickUntil = performance.now() + 300;
      select((current + (x < 0 ? 1 : -1) + slides.length) % slides.length);
    } else {
      scheduleTimer();
    }
  }

  viewport.addEventListener("pointerup", finishSwipe);
  viewport.addEventListener("pointercancel", finishSwipe);
  viewport.addEventListener("click", (event) => {
    if (event.detail > 0 && performance.now() < ignoreClickUntil) event.preventDefault();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pauseTimer();
    } else {
      scheduleTimer();
    }
  });

  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) fade?.finish();
  });

  scheduleTimer();
}

function initProducts() {
  const products = [...document.querySelectorAll(".product")].map((element) => ({
    element,
    toggle: element.querySelector(".details-toggle"),
    copy: element.querySelector(".product-copy"),
    summary: element.querySelector(".product-summary"),
    details: element.querySelector(".product-details"),
    expanded: false,
    animation: undefined,
  }));
  let lastOpened;

  const summaryObserver = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (target.parentElement.hasAttribute("data-expanded")) continue;
      const lineHeight = parseFloat(getComputedStyle(target).lineHeight);
      const lines = Math.max(1, Math.floor((contentRect.height + 0.1) / lineHeight));
      target.style.setProperty("--summary-lines", String(lines));
    }
  });

  function setExpanded(product, expanded, animate = true) {
    if (product.expanded === expanded) return;

    const previousHeight = product.element.getBoundingClientRect().height;
    product.animation?.cancel();
    product.expanded = expanded;
    product.element.toggleAttribute("data-expanded", expanded);
    product.toggle.setAttribute("aria-expanded", String(expanded));
    product.toggle.firstElementChild.textContent = expanded ? "Свернуть" : "Подробнее";
    product.summary.hidden = expanded;
    product.details.hidden = !expanded;

    const height = product.element.getBoundingClientRect().height;
    if (animate && !reducedMotion.matches && height !== previousHeight) {
      product.animation = product.element.animate(
        [{ height: previousHeight + "px" }, { height: height + "px" }],
        { duration: 280, easing: "ease-in-out" },
      );
    }
  }

  function collapseOthers(current, animate) {
    for (const product of products) {
      if (product !== current) setExpanded(product, false, animate);
    }
  }

  for (const product of products) {
    summaryObserver.observe(product.copy);
    product.toggle.addEventListener("click", () => {
      const expanded = !product.expanded;
      if (expanded) {
        lastOpened = product;
        if (gridLayout.matches) collapseOthers(product, true);
      }
      setExpanded(product, expanded);
    });
  }

  gridLayout.addEventListener("change", () => {
    if (gridLayout.matches) {
      const keep = lastOpened?.expanded ? lastOpened : products.find((product) => product.expanded);
      collapseOthers(keep, false);
    }
  });
}

function initRail(section) {
  const rail = section.querySelector(".rail");
  const cards = [...rail.children];
  const previous = section.querySelector("[data-scroll='-1']");
  const next = section.querySelector("[data-scroll='1']");
  const tolerance = 1;
  let intendedLeft;

  function scrollLimit() {
    return rail.scrollWidth - rail.clientWidth;
  }

  function updateControls() {
    const left = intendedLeft ?? rail.scrollLeft;
    previous.setAttribute("aria-disabled", String(left <= tolerance));
    next.setAttribute("aria-disabled", String(left >= scrollLimit() - tolerance));
  }

  function move(direction) {
    const limit = scrollLimit();
    const left = intendedLeft ?? rail.scrollLeft;
    const first = cards[0].offsetLeft;
    const stops = cards.map((card) => Math.min(card.offsetLeft - first, limit));
    const target = direction > 0
      ? stops.find((position) => position > left + tolerance) ?? limit
      : stops.findLast((position) => position < left - tolerance) ?? 0;

    if (Math.abs(target - left) <= tolerance) return;
    intendedLeft = target;
    rail.scrollTo({ left: target, behavior: reducedMotion.matches ? "instant" : "smooth" });
    updateControls();
  }

  function clearTarget() {
    intendedLeft = undefined;
    updateControls();
  }

  function updateLayout() {
    rail.tabIndex = gridLayout.matches ? -1 : 0;
    clearTarget();
  }

  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  rail.addEventListener("scroll", () => {
    if (Math.abs(rail.scrollLeft - intendedLeft) <= tolerance) intendedLeft = undefined;
    updateControls();
  }, { passive: true });
  rail.addEventListener("scrollend", clearTarget);
  rail.addEventListener("wheel", clearTarget, { passive: true });
  rail.addEventListener("pointerdown", clearTarget, { passive: true });
  rail.addEventListener("keydown", (event) => {
    if (gridLayout.matches || event.target !== rail) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  });

  new ResizeObserver(updateLayout).observe(rail);
  gridLayout.addEventListener("change", updateLayout);
  updateLayout();
}

initBanners();
initProducts();
document.querySelectorAll(".rail-section").forEach(initRail);
