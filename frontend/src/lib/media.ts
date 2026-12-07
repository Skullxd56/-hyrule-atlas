import type { ZeldaRecord, Category } from './zelda';
import { categoryRuneSvg } from './runes';

// Una única definición para Astro SSR y las tarjetas creadas al filtrar.
export const imageClasses = 'object-contain w-full h-full p-4 transition-transform duration-300 group-hover:scale-105';
export const mediaFrameClasses = (detail = false) => `record-media flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#132226] to-[#0B131E] ${detail ? 'record-media--detail' : 'h-56'}`;

export const fallbackEmblem = '<svg viewBox="0 0 120 120" fill="none" aria-hidden="true"><circle cx="60" cy="60" r="52" stroke="currentColor" opacity=".35"/><rect x="24" y="24" width="72" height="72" transform="rotate(45 60 60)" stroke="currentColor" opacity=".3"/><path d="M60 26 78 57H42zM41 59l18 31H23zm38 0 18 31H61z" fill="currentColor"/></svg>';
export function imageSource(record: ZeldaRecord): string | null {
  if (typeof record.image !== 'string' || record.image.includes('placehold.co')) return null;
  try { return new URL(record.image).protocol === 'https:' ? record.image : null; } catch { return null; }
}
function ready(image: HTMLImageElement) {
  const root = image.closest<HTMLElement>('[data-record-media]');
  if (root && image.naturalWidth > 0) root.dataset.imageReady = 'true';
}
function failed(image: HTMLImageElement) {
  const card = image.closest<HTMLElement>('.record-card');
  const root = image.closest<HTMLElement>('[data-record-media]');
  if (root) { delete root.dataset.imageReady; image.remove(); }
  if (card?.dataset.recordCategory && card.dataset.recordId) {
    const key = `${card.dataset.recordCategory}:${card.dataset.recordId}`;
    if (!failedImages.has(key)) {
      failedImages.add(key);
      const categoryBadge = document.querySelector<HTMLElement>(`[data-filter="${card.dataset.recordCategory}"] .category-count`);
      const allBadge = document.querySelector<HTMLElement>('[data-filter="all"] .category-count');
      const decrement = (badge: HTMLElement | null) => {
        if (!badge) return;
        const count = Number(badge.textContent?.replace(/\D/g, '') || 0);
        badge.textContent = String(Math.max(0, count - 1));
      };
      decrement(categoryBadge);
      decrement(allBadge);
      const archiveCount = document.querySelector<HTMLElement>('.archive-count');
      if (archiveCount) {
        const displayedCount = archiveCount.textContent?.match(/^[\d.]+/)?.[0] || '0';
        const count = Number(displayedCount.replace(/\./g, ''));
        archiveCount.textContent = `${Math.max(0, count - 1).toLocaleString('es-CL')} registros · 8 categorías`;
      }
    }
  }
  const grid = card?.closest<HTMLElement>('#record-grid');
  card?.remove();
  if (grid) {
    const visible = grid.querySelectorAll('.record-card').length;
    const status = document.querySelector<HTMLElement>('#results-count');
    if (status) status.textContent = status.textContent.replace(/^\d+/, String(visible));
    const empty = document.querySelector<HTMLElement>('#empty');
    if (empty && visible === 0) empty.hidden = false;
  }
}
const failedImages = new Set<string>();
export function initializeMedia() {
  document.addEventListener('load', (event) => { if (event.target instanceof HTMLImageElement && event.target.matches('[data-record-image]')) ready(event.target); }, true);
  document.addEventListener('error', (event) => { if (event.target instanceof HTMLImageElement && event.target.matches('[data-record-image]')) failed(event.target); }, true);
  document.querySelectorAll<HTMLImageElement>('[data-record-image]').forEach((image) => { if (image.complete) image.naturalWidth ? ready(image) : failed(image); });
}
export function createRecordMedia(record: ZeldaRecord, category: Category = 'games') {
  const root = document.createElement('div'); root.className = mediaFrameClasses(); root.dataset.recordMedia = ''; root.dataset.runeCategory = category; root.setAttribute('role', 'img'); root.setAttribute('aria-label', record.name);
  const rune = document.createElement('div'); rune.className = 'record-rune-mark'; rune.setAttribute('aria-hidden', 'true'); rune.innerHTML = categoryRuneSvg(category); root.append(rune);
  for (const [position, glyph] of [['tl','◆'],['tr','△'],['bl','△'],['br','◆']]) { const corner = document.createElement('span'); corner.className = 'record-rune-corner record-rune-corner--' + position; corner.setAttribute('aria-hidden','true'); corner.textContent = glyph; root.append(corner); }
  const fallback = document.createElement('div'); fallback.className = 'media-fallback'; fallback.setAttribute('aria-hidden', 'true');
  fallback.innerHTML = fallbackEmblem;
  const name = document.createElement('span'); name.textContent = record.name; fallback.append(name); root.append(fallback);
  const source = imageSource(record);
  if (source) {
    const image = document.createElement('img'); image.className = imageClasses; image.dataset.recordImage = ''; image.alt = ''; image.width = 600; image.height = 400; image.loading = 'lazy'; image.decoding = 'async'; image.src = source; root.append(image);
  }
  return root;
}
