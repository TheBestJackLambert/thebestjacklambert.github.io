// Homepage-specific hooks. Shared interactions handle navigation, filters,
// project previews, lightbox behavior, and the mode toggle.

document.addEventListener('DOMContentLoaded', () => {
  const year = document.getElementById('current-year');
  if (year) year.textContent = new Date().getFullYear();
});
