// =========================
// SCROLL SUAVE DEL MENÚ
// =========================
document.querySelectorAll("nav a").forEach((anchor) => {
  anchor.addEventListener("click", function (e) {
    e.preventDefault();

    const target = document.querySelector(this.getAttribute("href"));

    if (target) {
      target.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  });
});

// =========================
// ELEMENTOS A ANIMAR
// =========================
const sections = document.querySelectorAll("main section");

// Solo bloques internos de proyectos y habilidades
const fadeItems = document.querySelectorAll(
  "#proyectos .proyecto, #habilidades .skills-group"
);

// Agregamos clases base
sections.forEach((section) => {
  section.classList.add("fade-section");
});

fadeItems.forEach((item) => {
  item.classList.add("fade-item");
});

// =========================
// ANIMACIÓN DE SECCIONES
// =========================
function animateSections(windowHeight) {
  sections.forEach((section) => {
    const rect = section.getBoundingClientRect();

    const sectionTop = rect.top;
    const sectionBottom = rect.bottom;

    // Ajusta estos valores para controlar cuándo aparece/desaparece la sección
    const visibleStart = windowHeight * 0.25;
    const visibleEnd = windowHeight * 0.75;

    section.classList.remove("visible", "faded-up", "faded-down");

    if (sectionBottom < visibleStart) {
      section.classList.add("faded-up");
    } else if (sectionTop > visibleEnd) {
      section.classList.add("faded-down");
    } else {
      section.classList.add("visible");
    }
  });
}

// =========================
// ANIMACIÓN DE BLOQUES INTERNOS
// =========================
function animateFadeItems(windowHeight) {
  fadeItems.forEach((item) => {
    const rect = item.getBoundingClientRect();

    const itemTop = rect.top;
    const itemBottom = rect.bottom;

    const itemVisibleStart = windowHeight * 0.25;
    const itemVisibleEnd = windowHeight * 0.75;

    item.classList.remove("visible", "faded-up", "faded-down");

    if (itemBottom < itemVisibleStart) {
      // El bloque ya quedó arriba
      item.classList.add("faded-up");
    } else if (itemTop > itemVisibleEnd) {
      // El bloque todavía viene desde abajo
      item.classList.add("faded-down");
    } else {
      // El bloque está en zona visible
      item.classList.add("visible");
    }
  });
}

// =========================
// EJECUTAR ANIMACIONES
// =========================
function animateOnScroll() {
  const windowHeight = window.innerHeight;

  animateSections(windowHeight);
  animateFadeItems(windowHeight);
}

window.addEventListener("scroll", animateOnScroll);
window.addEventListener("load", animateOnScroll);
window.addEventListener("resize", animateOnScroll);