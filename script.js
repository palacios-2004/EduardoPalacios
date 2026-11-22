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

// =========================
// MODALES DE PROYECTOS
// =========================
document.querySelectorAll(".project-details-btn").forEach((button) => {
  button.addEventListener("click", () => {
    const modalId = button.getAttribute("data-modal-target");
    const modal = document.getElementById(modalId);

    if (modal && typeof modal.showModal === "function") {
      modal.showModal();
      modal.querySelector(".modal-close")?.focus();
    }
  });
});

document.querySelectorAll(".project-modal").forEach((modal) => {
  const closeButton = modal.querySelector(".modal-close");

  closeButton?.addEventListener("click", () => {
    modal.close();
  });

  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      modal.close();
    }
  });
});


// =========================
// LIGHTBOX / CARRUSEL DE EVIDENCIA
// =========================
const galleryButtons = Array.from(document.querySelectorAll(".evidence-slide[data-src][data-gallery]"));
const lightbox = document.getElementById("image-lightbox");
const lightboxImage = document.getElementById("lightbox-image");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxDescription = document.getElementById("lightbox-description");
const lightboxClose = lightbox?.querySelector(".lightbox-close");
const lightboxPrev = lightbox?.querySelector(".lightbox-prev");
const lightboxNext = lightbox?.querySelector(".lightbox-next");

let currentGallery = [];
let currentGalleryIndex = 0;

function updateLightbox(index) {
  if (!currentGallery.length || !lightboxImage || !lightboxTitle || !lightboxDescription) {
    return;
  }

  currentGalleryIndex = (index + currentGallery.length) % currentGallery.length;
  const currentButton = currentGallery[currentGalleryIndex];

  lightboxImage.src = currentButton.dataset.src || "";
  lightboxImage.alt = currentButton.querySelector("img")?.alt || "";
  lightboxTitle.textContent = currentButton.dataset.title || "";
  lightboxDescription.textContent = currentButton.dataset.description || "";
}

galleryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (!lightbox || typeof lightbox.showModal !== "function") {
      return;
    }

    const galleryId = button.dataset.gallery;
    if (!galleryId || !button.dataset.src) {
      return;
    }

    currentGallery = galleryButtons.filter((item) => item.dataset.gallery === galleryId && item.dataset.src);
    const index = currentGallery.indexOf(button);
    if (index < 0) {
      return;
    }

    updateLightbox(index);
    lightbox.showModal();
    lightboxClose?.focus();
  });
});

lightboxClose?.addEventListener("click", () => {
  lightbox?.close();
});

lightboxPrev?.addEventListener("click", () => {
  updateLightbox(currentGalleryIndex - 1);
});

lightboxNext?.addEventListener("click", () => {
  updateLightbox(currentGalleryIndex + 1);
});

lightbox?.addEventListener("click", (event) => {
  if (event.target === lightbox) {
    lightbox.close();
  }
});

lightbox?.addEventListener("keydown", (event) => {
  if (!lightbox || !lightbox.open) {
    return;
  }

  if (event.key === "Tab") {
    const controls = [lightboxClose, lightboxPrev, lightboxNext].filter(
      (control) => control && !control.disabled
    );
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  if (event.key === "ArrowLeft") {
    updateLightbox(currentGalleryIndex - 1);
  }

  if (event.key === "ArrowRight") {
    updateLightbox(currentGalleryIndex + 1);
  }
});
