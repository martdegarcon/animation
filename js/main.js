/* =========================================================
   Белая гора — main.js
   GSAP 3.12 + ScrollTrigger + Lenis
   ========================================================= */

(function () {
  "use strict";

  const FRAME_COUNT = 304;
  const framePath = (i) =>
    "seq_capcut_4k/f_" + String(i).padStart(3, "0") + ".jpg";

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  /* ---------- DOM ---------- */
  const preloader = document.getElementById("preloader");
  const preloaderSigilDraw = document.getElementById("preloaderSigilDraw");
  const siteNav = document.getElementById("siteNav");
  const canvas = document.getElementById("heroCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const heroRailFill = document.getElementById("heroRailFill");
  const heroContent = document.getElementById("heroContent");
  const heroTicker = document.getElementById("heroTicker");
  const heroScrollHint = document.getElementById("heroScrollHint");
  const roomsPinWrap = document.getElementById("roomsPinWrap");
  const roomsPin = document.getElementById("roomsPin");
  const roomsTrack = document.getElementById("roomsTrack");
  const roomsProgress = document.getElementById("roomsProgress");
  const activityList = document.getElementById("activityList");
  const activityCursor = document.getElementById("activityCursor");
  const activityCursorImg = document.getElementById("activityCursorImg");

  /* ---------- Typography: hanging prepositions ---------- */
  function fixTypography(root) {
    const skip = "SCRIPT,STYLE,CODE,PRE,TEXTAREA,NOSCRIPT,SVG";
    const re =
      /(^|[ \u00A0\n])([аАвВиИкКсСуУоОяЯ]|[Нн]а|[Нн]е|[Нн]о|[Оо]т|[Пп]о|[Сс]о|[Ии]з|[Зз]а|[Дд]о|[Оо]б|[Кк]о|[Вв]о|[Дд]ля|[Пп]ри|[Пп]од|[Бб]ез|[Нн]ад)(\s+)(?=[\u0400-\u04FFa-zA-ZЁё«("0-9])/g;

    const walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (skip.split(",").includes(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest("script, style, code, pre, textarea, svg, noscript")) {
          return NodeFilter.FILTER_REJECT;
        }
        if (!node.nodeValue || !/[а-яА-ЯёЁ]/.test(node.nodeValue)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const next = node.nodeValue.replace(re, "$1$2\u00A0");
      if (next !== node.nodeValue) node.nodeValue = next;
    });
  }
  function wrapChars(el) {
    const text = el.textContent;
    el.textContent = "";
    const frag = document.createDocumentFragment();
    for (const ch of text) {
      const span = document.createElement("span");
      span.textContent = ch === " " ? "\u00A0" : ch;
      frag.appendChild(span);
    }
    el.appendChild(frag);
    return el.querySelectorAll("span");
  }

  function prepareConceptLines() {
    document.querySelectorAll("[data-reveal-line]").forEach((line) => {
      const text = line.textContent;
      line.textContent = "";
      const inner = document.createElement("span");
      inner.textContent = text;
      line.appendChild(inner);
    });
  }

  /* ---------- Preloader sigil draw (driven by frame load) ---------- */
  let sigilDrawn = false;
  let assetsReady = false;
  let sigilReady = false;
  let loadPct = 0;

  function tryHidePreloader() {
    if (!sigilDrawn || !assetsReady) return;
    setTimeout(hidePreloader, reducedMotion ? 0 : 320);
  }

  function setSigilProgress(pct) {
    if (!preloaderSigilDraw || !sigilReady) return;
    const p = Math.max(0, Math.min(100, pct));
    const hidden = 100 - p;
    preloaderSigilDraw.style.clipPath = "inset(0 0 " + hidden + "% 0)";
    if (p >= 100) {
      preloaderSigilDraw.classList.add("is-complete");
      if (!sigilDrawn) {
        sigilDrawn = true;
        tryHidePreloader();
      }
    }
  }

  function initPreloaderSigil() {
    if (!preloaderSigilDraw) {
      sigilReady = true;
      sigilDrawn = true;
      tryHidePreloader();
      return;
    }

    const mount = (html) => {
      preloaderSigilDraw.innerHTML = html;
      const path =
        preloaderSigilDraw.querySelector("#preloaderSigilPath") ||
        preloaderSigilDraw.querySelector("path");
      if (path) {
        path.removeAttribute("stroke");
        path.classList.add("preloader-sigil-path");
      }
      sigilReady = true;
      if (reducedMotion) {
        setSigilProgress(100);
      } else {
        setSigilProgress(loadPct);
      }
    };

    fetch("img/sigil.svg")
      .then((r) => r.text())
      .then((svgText) => mount(svgText))
      .catch(() =>
        mount(
          '<img class="preloader-sigil-img" src="img/sigil.png" alt="" width="812" height="1024">'
        )
      );
  }

  /* ---------- Frame loading ---------- */
  const images = new Array(FRAME_COUNT);
  let loadedCount = 0;
  const loadPromises = [];

  function updatePreloaderProgress() {
    loadPct = Math.round((loadedCount / FRAME_COUNT) * 100);
    setSigilProgress(loadPct);
  }

  for (let i = 1; i <= FRAME_COUNT; i++) {
    const img = new Image();
    img.src = framePath(i);
    images[i - 1] = img;
    const p = (
      img.decode
        ? img.decode().catch(
            () =>
              new Promise((res) => {
                img.onload = img.onerror = res;
              })
          )
        : new Promise((res) => {
            img.onload = img.onerror = res;
          })
    ).then(() => {
      loadedCount++;
      updatePreloaderProgress();
    });
    loadPromises.push(p);
  }

  /* ---------- Canvas draw (cross-dissolve) ---------- */
  const CANVAS_SCALE = Math.min(window.devicePixelRatio || 1, 2);
  let lastKey = "";
  let heroRevealed = false;
  let heroProgress = 0;

  function resizeCanvas() {
    canvas.width = window.innerWidth * CANVAS_SCALE;
    canvas.height = window.innerHeight * CANVAS_SCALE;
    lastKey = "";
  }

  function drawCover(img, cw, ch) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (!iw || !ih) return;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawFrame(floatIdx, force) {
    const maxI = FRAME_COUNT - 1;
    const clamped = Math.min(maxI, Math.max(0, floatIdx));
    const i0 = Math.floor(clamped);
    const i1 = Math.min(maxI, i0 + 1);
    const t = clamped - i0;
    const key = i0 + ":" + Math.round(t * 20);
    if (key === lastKey && !force) return;
    const imgA = images[i0];
    if (!imgA || !imgA.naturalWidth) return;
    lastKey = key;
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.globalAlpha = 1;
    drawCover(imgA, cw, ch);
    const imgB = images[i1];
    if (t > 0.01 && i1 !== i0 && imgB && imgB.naturalWidth) {
      ctx.globalAlpha = t;
      drawCover(imgB, cw, ch);
      ctx.globalAlpha = 1;
    }
  }

  function revealHeroContent() {
    if (heroRevealed || !heroContent) return;
    heroRevealed = true;
    heroContent.classList.add("is-visible");
    const parts = heroContent.querySelectorAll(
      ".hero-title, .hero-desc, .btn"
    );
    gsap.fromTo(
      parts,
      { opacity: 0, y: 28 },
      {
        opacity: 1,
        y: 0,
        duration: 0.95,
        stagger: 0.12,
        ease: "power3.out",
        overwrite: true,
      }
    );
  }

  function hideHeroContent() {
    if (!heroRevealed || !heroContent) return;
    heroRevealed = false;
    const parts = heroContent.querySelectorAll(
      ".hero-title, .hero-desc, .btn"
    );
    gsap.to(parts, {
      opacity: 0,
      y: 24,
      duration: 0.35,
      ease: "power2.in",
      overwrite: true,
      onComplete: () => heroContent.classList.remove("is-visible"),
    });
  }

  function renderAtProgress(progress) {
    heroProgress = progress;
    // Frames finish by ~0.78; remaining scroll holds the last frame + copy
    const frameProgress = Math.min(1, progress / 0.78);
    const floatIdx = frameProgress * (FRAME_COUNT - 1);
    drawFrame(floatIdx);
    if (heroRailFill) heroRailFill.style.height = Math.min(1, progress) * 100 + "%";

    // Nav + right card appear with hero copy (after frame scrub)
    const uiOn = progress >= 0.8;
    if (siteNav) siteNav.classList.toggle("is-visible", uiOn);
    if (heroTicker) heroTicker.classList.toggle("is-visible", uiOn);

    // Scroll hint: show only at the very start of the hero scrub
    if (heroScrollHint) {
      heroScrollHint.classList.toggle("is-visible", progress < 0.06);
    }

    // Show copy after frame scrub is done, with room to read before unpin
    if (uiOn) {
      revealHeroContent();
    } else {
      hideHeroContent();
    }
  }

  /* ---------- Hero bottom-right info ticker ---------- */
  function initHeroTicker() {
    const track = document.getElementById("heroTickerTrack");
    const dotsWrap = document.getElementById("heroTickerDots");
    const img = document.getElementById("heroTickerImg");
    const label = document.getElementById("heroTickerLabel");
    if (!track || !dotsWrap) return;

    const items = Array.from(track.querySelectorAll(".hero-ticker-item"));
    if (items.length < 2) return;

    items.forEach((_, i) => {
      const dot = document.createElement("span");
      if (i === 0) dot.classList.add("is-active");
      dotsWrap.appendChild(dot);
    });
    const dots = Array.from(dotsWrap.children);

    let index = 0;
    const INTERVAL = 2800;

    function goTo(next) {
      const prev = items[index];
      prev.classList.remove("is-active");
      prev.classList.add("is-exit");
      setTimeout(() => prev.classList.remove("is-exit"), 560);

      index = next;
      const current = items[index];
      current.classList.add("is-active");
      dots.forEach((d, i) => d.classList.toggle("is-active", i === index));

      const nextTitle = current.getAttribute("data-title");
      if (label && nextTitle) {
        label.style.opacity = "0";
        setTimeout(() => {
          label.textContent = nextTitle;
          label.style.opacity = "1";
        }, 180);
      }

      const nextImg = current.getAttribute("data-img");
      if (img && nextImg) {
        img.style.opacity = "0";
        setTimeout(() => {
          img.src = nextImg;
          img.style.opacity = "1";
        }, 220);
      }
    }

    setInterval(() => {
      if (reducedMotion) return;
      goTo((index + 1) % items.length);
    }, INTERVAL);
  }

  /* ---------- Lenis + ScrollTrigger ---------- */
  let lenis;

  function initSmoothScroll() {
    gsap.registerPlugin(ScrollTrigger);

    if (!reducedMotion) {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => 1 - Math.pow(1 - t, 3),
        smoothWheel: true,
        smoothTouch: false,
        autoRaf: false,
      });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }

    // Anchor links via Lenis
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        const id = link.getAttribute("href");
        if (!id || id === "#") return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        if (lenis) {
          lenis.scrollTo(target, { offset: -20 });
        } else {
          target.scrollIntoView({ behavior: "smooth" });
        }
      });
    });
  }

  function initHeroScroll() {
    ScrollTrigger.create({
      trigger: "#heroScroll",
      start: "top top",
      end: "bottom bottom",
      scrub: 1,
      onUpdate: (self) => renderAtProgress(self.progress),
    });

    // Solid / collapse nav on scroll direction
    ScrollTrigger.create({
      trigger: "#heroScroll",
      start: "bottom top",
      onEnter: () => siteNav && siteNav.classList.add("is-solid"),
      onLeaveBack: () => siteNav && siteNav.classList.remove("is-solid"),
    });

    initNavCollapse();
  }

  function initNavCollapse() {
    if (!siteNav) return;
    let ticking = false;

    function update() {
      const y = lenis ? lenis.scroll : window.scrollY || window.pageYOffset;
      siteNav.classList.toggle("is-scrolled", y > 40);
      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    }

    if (lenis) {
      lenis.on("scroll", onScroll);
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    update();
  }

  /* ---------- Rooms horizontal pin (desktop only) ---------- */
  function initRoomsScroll() {
    if (!roomsTrack || !roomsPinWrap) return;

    if (reducedMotion) {
      roomsPinWrap.classList.add("is-native-scroll");
      return;
    }

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1601px)", () => {
      const getScrollAmount = () => {
        const total = roomsTrack.scrollWidth;
        return -(total - window.innerWidth);
      };

      const tween = gsap.to(roomsTrack, {
        x: getScrollAmount,
        ease: "none",
        scrollTrigger: {
          trigger: roomsPinWrap,
          pin: true,
          scrub: 0.65,
          anticipatePin: 1,
          start: "top top",
          end: () =>
            "+=" + Math.max(window.innerWidth, Math.abs(getScrollAmount()) * 1.05),
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (roomsProgress) {
              roomsProgress.style.width = self.progress * 100 + "%";
            }
          },
        },
      });

      return () => {
        if (tween.scrollTrigger) tween.scrollTrigger.kill();
        tween.kill();
        gsap.set(roomsTrack, { clearProps: "transform,x" });
        if (roomsProgress) roomsProgress.style.width = "0%";
      };
    });
  }

  /* ---------- Mobile nav drawer ---------- */
  function initNavDrawer() {
    const burger = document.getElementById("navBurger");
    const drawer = document.getElementById("navDrawer");
    if (!burger || !drawer) return;

    function setOpen(open) {
      document.documentElement.classList.toggle("nav-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      if (siteNav) siteNav.classList.add("is-visible");
    }

    burger.addEventListener("click", (e) => {
      e.stopPropagation();
      setOpen(!document.documentElement.classList.contains("nav-open"));
    });

    drawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
  }

  /* ---------- Concept line reveals ---------- */
  function initConceptReveals() {
    document.querySelectorAll("[data-reveal-line]").forEach((line) => {
      const inner = line.querySelector("span");
      if (!inner) return;

      if (reducedMotion) {
        gsap.set(inner, { yPercent: 0, opacity: 1 });
        return;
      }

      gsap.set(inner, { yPercent: 110, opacity: 0 });
      gsap.to(inner, {
        yPercent: 0,
        opacity: 1,
        duration: 1.05,
        ease: "power3.out",
        scrollTrigger: {
          trigger: line,
          start: "top 92%",
          toggleActions: "play none none none",
          once: true,
        },
      });
    });
  }

  /* ---------- Generic fade-up on sections ---------- */
  function initFadeUps() {
    gsap.utils
      .toArray(
        ".advantage, .butler-point, .howto-way, .partner-card, .loyalty-card, .review-card, .program-card"
      )
      .forEach((el, i) => {
        gsap.from(el, {
          opacity: 0,
          y: 36,
          duration: 0.85,
          ease: "power3.out",
          delay: (i % 4) * 0.05,
          scrollTrigger: {
            trigger: el,
            start: "top 90%",
            toggleActions: "play none none none",
          },
        });
      });

    gsap.utils.toArray(".section-title, .section-desc").forEach((el) => {
      gsap.from(el, {
        opacity: 0,
        y: 24,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          toggleActions: "play none none none",
        },
      });
    });
  }

  /* ---------- Parallax images ---------- */
  function initParallax() {
    document.querySelectorAll("[data-parallax]").forEach((img) => {
      gsap.fromTo(
        img,
        { yPercent: -12 },
        {
          yPercent: 12,
          ease: "none",
          scrollTrigger: {
            trigger: img.parentElement,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    });

    // Soft parallax on fullscreen panels
    document
      .querySelectorAll(
        ".gastro-panel img, .howto-bg img, .valley-bg img"
      )
      .forEach((img) => {
        gsap.fromTo(
          img,
          { scale: 1.08, y: "-4%" },
          {
            y: "4%",
            ease: "none",
            scrollTrigger: {
              trigger: img.closest("section, .gastro-panel"),
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          }
        );
      });
  }

  /* ---------- Activities cursor image ---------- */
  function initActivitiesCursor() {
    if (!activityList) return;

    // Mobile / tablet: tap to expand preview under the row
    activityList.querySelectorAll(".activity-item").forEach((item) => {
      const src = item.getAttribute("data-img");
      if (src && !item.querySelector(".activity-preview")) {
        const img = document.createElement("img");
        img.className = "activity-preview";
        img.src = src;
        img.alt = "";
        img.loading = "lazy";
        item.appendChild(img);
      }

      item.addEventListener("click", () => {
        if (window.innerWidth >= 960) return;
        const wasOpen = item.classList.contains("is-open");
        activityList.querySelectorAll(".activity-item").forEach((el) => {
          el.classList.remove("is-open");
        });
        if (!wasOpen) item.classList.add("is-open");
      });
    });

    if (!activityCursor || window.innerWidth < 960 || reducedMotion) return;

    let active = false;
    const xTo = gsap.quickTo(activityCursor, "left", {
      duration: 0.45,
      ease: "power3.out",
    });
    const yTo = gsap.quickTo(activityCursor, "top", {
      duration: 0.45,
      ease: "power3.out",
    });

    activityList.querySelectorAll(".activity-item").forEach((item) => {
      item.addEventListener("mouseenter", () => {
        if (window.innerWidth < 960) return;
        const src = item.getAttribute("data-img");
        if (src && activityCursorImg) activityCursorImg.src = src;
        activityCursor.classList.add("is-active");
        active = true;
      });
      item.addEventListener("mouseleave", () => {
        activityCursor.classList.remove("is-active");
        active = false;
      });
    });

    window.addEventListener(
      "mousemove",
      (e) => {
        if (!active || window.innerWidth < 960) return;
        xTo(e.clientX);
        yTo(e.clientY);
      },
      { passive: true }
    );
  }

  /* ---------- Programs filter ---------- */
  function initProgramsFilter() {
    const pills = document.querySelectorAll(".cat-pill");
    const cards = document.querySelectorAll(".program-card");
    if (!pills.length) return;

    pills.forEach((pill) => {
      pill.addEventListener("click", () => {
        pills.forEach((p) => p.classList.remove("is-active"));
        pill.classList.add("is-active");
        const filter = pill.getAttribute("data-filter");
        cards.forEach((card) => {
          const cat = card.getAttribute("data-cat");
          const show = filter === "all" || cat === filter;
          card.classList.toggle("is-hidden", !show);
        });
      });
    });
  }

  /* ---------- Footer logo letter reveal ---------- */
  function initFooterLogo() {
    const logo = document.querySelector(".footer-logo");
    if (!logo) return;
    const chars = wrapChars(logo);
    gsap.from(chars, {
      opacity: 0,
      y: 40,
      duration: 0.7,
      stagger: 0.03,
      ease: "power3.out",
      scrollTrigger: {
        trigger: logo,
        start: "top 90%",
        toggleActions: "play none none none",
      },
    });
  }

  /* ---------- Boot ---------- */
  function hidePreloader() {
    if (!preloader) return;
    gsap.to(preloader, {
      opacity: 0,
      duration: 0.65,
      ease: "power2.out",
      onComplete: () => {
        preloader.classList.add("is-done");
        preloader.style.display = "none";
        ScrollTrigger.refresh();
      },
    });
  }

  function initAll() {
    fixTypography(document.body);
    prepareConceptLines();
    initSmoothScroll();
    resizeCanvas();
    window.addEventListener("resize", () => {
      resizeCanvas();
      drawFrame(heroProgress * (FRAME_COUNT - 1), true);
      ScrollTrigger.refresh();
    });

    drawFrame(0.0001, true);
    initHeroScroll();
    initHeroTicker();
    initRoomsScroll();
    initConceptReveals();
    initFadeUps();
    initParallax();
    initActivitiesCursor();
    initProgramsFilter();
    initFooterLogo();
    initNavDrawer();

    // Keep canvas painting on resize during hero
    ScrollTrigger.addEventListener("refresh", () => {
      lastKey = "";
    });

    requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  // Typography as early as possible
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => fixTypography(document.body));
  } else {
    fixTypography(document.body);
  }

  // Start sigil draw immediately
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPreloaderSigil);
  } else {
    initPreloaderSigil();
  }

  Promise.all(loadPromises).then(() => {
    loadPct = 100;
    setSigilProgress(100);
    assetsReady = true;
    initAll();
    tryHidePreloader();
  });
})();
