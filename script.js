// =========================
// SCROLL SUAVE DEL MENÚ
// =========================
document.querySelectorAll("nav a").forEach((anchor) => {
  anchor.addEventListener("click", function (e) {
    e.preventDefault();

    const target = document.querySelector(this.getAttribute("href"));

    if (target) {
      target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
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

// Observa cerca del viewport para mantener legible todo contenido visible.
const animatedElements = [...sections, ...fadeItems];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let animationObserver = null;

function configureScrollAnimations() {
  animationObserver?.disconnect();
  animationObserver = null;

  animatedElements.forEach((element) => {
    element.classList.remove("fade-section", "fade-item", "visible", "offscreen-above", "offscreen-below");
  });

  if (reducedMotion.matches || !("IntersectionObserver" in window)) {
    return;
  }

  animationObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const state = entry.isIntersecting
        ? "visible"
        : entry.boundingClientRect.bottom < (entry.rootBounds?.top ?? -64) ? "offscreen-above" : "offscreen-below";
      if (!entry.target.classList.contains(state)) {
        entry.target.classList.remove("visible", "offscreen-above", "offscreen-below");
        entry.target.classList.add(state);
      }
    });
  }, { rootMargin: "64px 0px" });

  sections.forEach((section) => section.classList.add("fade-section"));
  fadeItems.forEach((item) => item.classList.add("fade-item"));
  animatedElements.forEach((element) => animationObserver.observe(element));
}

configureScrollAnimations();
reducedMotion.addEventListener("change", configureScrollAnimations);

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
