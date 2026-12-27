export const TILE_MENU_CONFIG = {
  title: "TILE MENU",
  jsonPath: "./TileMenu.json",
  // 公開用リンク集として開く際のデフォルト挙動（true: 新規タブ / false: 同一タブ）
  openInNewTab: true,
  // タブレットで押しやすいようタイル間に少し隙間を入れる場合（px）
  tileGap: 0,
  // タイル角丸（px、0でフラット）
  tileRadius: 0
};

export function showModal(title, msg) {
  const titleEl = document.getElementById("alert-modal-title");
  const msgEl = document.getElementById("alert-modal-message");
  const modalEl = document.getElementById("alert-modal");
  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = msg;
  if (modalEl) modalEl.classList.add("active");
}

document.getElementById("alert-modal-ok")?.addEventListener("click", () => {
  document.getElementById("alert-modal")?.classList.remove("active");
});