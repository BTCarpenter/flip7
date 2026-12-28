// Apply the saved theme before the first paint, including on offline launches.
const THEME_KEY = "flip7-classic-theme";
function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#191917" : "#f5f2eb";
}

try {
  applyTheme(localStorage.getItem(THEME_KEY) === "dark");
} catch {
  // The toggle still works for this session when storage is unavailable.
}

document.addEventListener("DOMContentLoaded", () => {
  const button = document.querySelector("#theme-button");
  button.setAttribute("aria-pressed", String(document.documentElement.classList.contains("dark")));
  button.addEventListener("click", () => {
    const dark = !document.documentElement.classList.contains("dark");
    applyTheme(dark);
    button.setAttribute("aria-pressed", String(dark));
    try {
      localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    } catch {
      showToast("Theme changed for this session only");
    }
  });
});
