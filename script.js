
/* =========================================
   1. HIGHLIGHT FOKUS KARIER
========================================= */

const focusButton = document.getElementById("toggle-focus-btn");
const aboutSection = document.getElementById("about");
const statusNote = document.getElementById("status-note");

let isHighlighted = false;

if (focusButton && aboutSection && statusNote) {
  focusButton.addEventListener("click", () => {
    isHighlighted = !isHighlighted;

    aboutSection.classList.toggle("focus-active", isHighlighted);

    statusNote.textContent = isHighlighted
      ? "Status tampilan: Bagian Profil & Arah Karier sedang di-highlight"
      : "Status tampilan: Normal";
  });
}


/* =========================================
   2. COSMIC CANVAS SETUP
========================================= */

(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  function createCanvas(id, zIndex) {
    let canvas = document.getElementById(id);

    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = id;
      document.body.appendChild(canvas);
    }

    canvas.style.position = "fixed";
    canvas.style.inset = "0";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = zIndex;

    return {
      canvas,
      ctx: canvas.getContext("2d")
    };
  }

  const starLayer = createCanvas("star-canvas", "1");
  const meteorLayer = createCanvas("meteor-canvas", "9999");

  const starCanvas = starLayer.canvas;
  const starCtx = starLayer.ctx;

  const meteorCanvas = meteorLayer.canvas;
  const ctx = meteorLayer.ctx;

  if (!starCtx || !ctx) return;

  let width = window.innerWidth;
  let height = window.innerHeight;

  let stars = [];
  let particles = [];

  const mouse = {
    x: -1000,
    y: -1000,
    active: false
  };

  const meteorTrail = [];


/* =========================================
   3. RESIZE CANVAS
========================================= */

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    width = window.innerWidth;
    height = window.innerHeight;

    [starCanvas, meteorCanvas].forEach(canvas => {
      canvas.width = width * dpr;
      canvas.height = height * dpr;

      canvas.style.width = width + "px";
      canvas.style.height = height + "px";

      const context = canvas.getContext("2d");
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    });

    createStars();
    createParticles();
  }


/* =========================================
   4. BLACK PURPLE STARFIELD
========================================= */

  function createStars() {
    stars = [];

    const amount = Math.min(
      Math.floor((width * height) / 4200),
      280
    );

    for (let i = 0; i < amount; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 1.5 + 0.35,
        alpha: Math.random() * 0.65 + 0.25,
        speed: Math.random() * 0.018 + 0.004,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.65
          ? "216,180,254"
          : "255,255,255",
        sparkle: Math.random() > 0.94
      });
    }
  }

  function drawStars(time) {
    starCtx.clearRect(0, 0, width, height);

    stars.forEach(star => {
      const twinkle =
        0.55 + Math.sin(time * star.speed + star.phase) * 0.35;

      const alpha = star.alpha * twinkle;

      starCtx.beginPath();
      starCtx.arc(
        star.x,
        star.y,
        star.size,
        0,
        Math.PI * 2
      );

      starCtx.fillStyle =
        `rgba(${star.color},${alpha})`;

      starCtx.shadowBlur = star.sparkle ? 12 : 5;
      starCtx.shadowColor = "#c084fc";
      starCtx.fill();

      if (star.sparkle) {
        starCtx.strokeStyle =
          `rgba(255,255,255,${alpha * 0.55})`;

        starCtx.lineWidth = 0.7;

        starCtx.beginPath();
        starCtx.moveTo(star.x - 5, star.y);
        starCtx.lineTo(star.x + 5, star.y);
        starCtx.moveTo(star.x, star.y - 5);
        starCtx.lineTo(star.x, star.y + 5);
        starCtx.stroke();
      }

      starCtx.shadowBlur = 0;
    });
  }


/* =========================================
   5. PURPLE PARTICLE NETWORK
========================================= */

  function createParticles() {
    particles = [];

    const amount = width < 600 ? 22 : 48;

    for (let i = 0; i < amount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        size: Math.random() * 1.5 + 0.5
      });
    }
  }

  function drawParticles() {
    particles.forEach((p, i) => {
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      // Tarikan cahaya halus di sekitar kursor
      if (mouse.active) {
        const dx = mouse.x - p.x;
        const dy = mouse.y - p.y;
        const distance = Math.hypot(dx, dy);

        if (distance < 130 && distance > 0) {
          p.x -= (dx / distance) * 0.12;
          p.y -= (dy / distance) * 0.12;
        }
      }

      starCtx.beginPath();
      starCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);

      starCtx.fillStyle = "rgba(192,132,252,0.65)";
      starCtx.shadowBlur = 9;
      starCtx.shadowColor = "#a855f7";
      starCtx.fill();
      starCtx.shadowBlur = 0;

      for (let j = i + 1; j < particles.length; j++) {
        const other = particles[j];
        const distance = Math.hypot(
          p.x - other.x,
          p.y - other.y
        );

        if (distance < 125) {
          starCtx.beginPath();
          starCtx.moveTo(p.x, p.y);
          starCtx.lineTo(other.x, other.y);

          starCtx.strokeStyle =
            `rgba(168,85,247,${(1 - distance / 125) * 0.18})`;

          starCtx.lineWidth = 0.7;
          starCtx.stroke();
        }
      }
    });
  }


/* =========================================
   6. METEOR POINTER TRACKING
========================================= */

  window.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;

    const x = event.clientX;
    const y = event.clientY;

    mouse.x = x;
    mouse.y = y;
    mouse.active = true;

    document.body.style.setProperty(
      "--mouse-x",
      x + "px"
    );

    document.body.style.setProperty(
      "--mouse-y",
      y + "px"
    );

    const last = meteorTrail[0];

    if (!last || Math.hypot(x - last.x, y - last.y) > 1.5) {
      meteorTrail.unshift({
        x,
        y,
        age: 0
      });
    }

    if (meteorTrail.length > 32) {
      meteorTrail.pop();
    }
  });

  window.addEventListener("blur", () => {
    mouse.active = false;
  });

  window.addEventListener("focus", () => {
    mouse.active = true;
  });

  document.addEventListener("mouseleave", () => {
    mouse.active = false;
  });


/* =========================================
   7. SMOOTH CURVED METEOR TRAIL
========================================= */


function drawCurvedTrail() {
  if (meteorTrail.length < 3) return;

  const points = meteorTrail;
  const head = points[0];
  const tail = points[points.length - 1];

  const gradient = ctx.createLinearGradient(
    head.x, head.y,
    tail.x, tail.y
  );

  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.15, "#f5eaff");
  gradient.addColorStop(0.4, "#d8b4fe");
  gradient.addColorStop(0.75, "rgba(168,85,247,0.4)");
  gradient.addColorStop(1, "rgba(139,92,246,0)");

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = gradient;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];

    const progress = 1 - i / points.length;
    const fade = Math.max(0, 1 - a.age / 30);

    const dx = b.x - a.x;
    const dy = b.y - a.y;

    const distance = Math.hypot(dx, dy);
    if (distance < 0.1) continue;

    // Ekor lebar di dekat kepala dan meruncing di belakang
    const taper = Math.pow(progress, 1.4);

    const middleX = (a.x + b.x) / 2;
    const middleY = (a.y + b.y) / 2;

    ctx.globalAlpha = fade;

    // Kabut ungu
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(
      middleX, middleY,
      b.x, b.y
    );

    ctx.lineWidth = 30 * taper + 0.2;
    ctx.strokeStyle = "rgba(168,85,247,0.35)";
    ctx.shadowBlur = 28;
    ctx.shadowColor = "#a855f7";
    ctx.stroke();

    // Cahaya lavender
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(
      middleX, middleY,
      b.x, b.y
    );

    ctx.lineWidth = 17 * taper + 0.2;
    ctx.strokeStyle = gradient;
    ctx.shadowBlur = 20;
    ctx.shadowColor = "#d8b4fe";
    ctx.stroke();

    // Inti putih
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);

    ctx.lineWidth = 5 * taper + 0.15;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.shadowBlur = 13;
    ctx.shadowColor = "#ffffff";
    ctx.stroke();
  }

  ctx.restore();
}


/* =========================================
   8. METEOR HEAD & GLOW
========================================= */

  function drawMeteorHead() {
    if (meteorTrail.length === 0) return;

    const head = meteorTrail[0];

    ctx.save();

    // Kabut cahaya di sekitar kepala
    const glow = ctx.createRadialGradient(
      head.x, head.y, 0,
      head.x, head.y, 38
    );

    glow.addColorStop(0, "rgba(255,255,255,0.95)");
    glow.addColorStop(0.12, "rgba(255,255,255,0.85)");
    glow.addColorStop(0.32, "rgba(216,180,254,0.55)");
    glow.addColorStop(0.65, "rgba(168,85,247,0.20)");
    glow.addColorStop(1, "rgba(139,92,246,0)");

    ctx.beginPath();
    ctx.arc(head.x, head.y, 38, 0, Math.PI * 2);

    ctx.fillStyle = glow;
    ctx.fill();

    // Inti meteor putih terang
    ctx.beginPath();
    ctx.arc(head.x, head.y, 5, 0, Math.PI * 2);

    ctx.fillStyle = "#ffffff";
    ctx.shadowBlur = 24;
    ctx.shadowColor = "#ffffff";
    ctx.fill();

    ctx.restore();
  }


/* =========================================
   9. METEOR FADE
========================================= */

  function updateTrail() {
    for (let i = meteorTrail.length - 1; i >= 0; i--) {
      meteorTrail[i].age++;

      if (meteorTrail[i].age > 30) {
        meteorTrail.splice(i, 1);
      }
    }
  }


/* =========================================
   10. ANIMATION LOOP
========================================= */

  let animationId = null;

  function animate(time) {
    starCtx.clearRect(0, 0, width, height);
    ctx.clearRect(0, 0, width, height);

    drawStars(time);
    drawParticles();

    updateTrail();
    drawCurvedTrail();

    if (mouse.active) {
      drawMeteorHead();
    }

    animationId = requestAnimationFrame(animate);
  }


/* =========================================
   11. NAVIGATION CLICK EFFECT
========================================= */

  document.querySelectorAll(".nav-links a").forEach(link => {
    link.addEventListener("click", () => {
      link.classList.remove("nav-pulse");

      void link.offsetWidth;

      link.classList.add("nav-pulse");
    });
  });


/* =========================================
   12. INITIALIZATION
========================================= */

  resizeCanvas();

  window.addEventListener("resize", resizeCanvas);

  animate(0);


/* =========================================
   13. TAB VISIBILITY
========================================= */

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(animationId);
      animationId = null;
    } else if (animationId === null) {
      animate(0);
    }
  });

})();
