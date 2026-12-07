export type RuneCategory = 'games' | 'characters' | 'items' | 'monsters' | 'bosses' | 'dungeons' | 'places' | 'staff';

const symbols: Record<RuneCategory, string> = {
  games: '<path d="M60 16 38 54h44L60 16Zm0 40L38 94h44L60 56Zm-22-2L16 90h44L38 54Zm44 0L60 90h44L82 54Z"/>',
  characters: '<path d="M14 60Q60 18 106 60 60 102 14 60Z"/><circle cx="60" cy="60" r="17"/><path d="M60 78v25l-8-9m8-16 8 10M37 40l-7-9m20 1-3-12m26 12 3-12m12 20 7-9"/>',
  items: '<path d="M60 13 68 42 91 58 72 62 60 108 48 62 29 58 52 42 60 13Z"/><path d="M45 70 33 84h54L75 70M60 28v63"/>',
  monsters: '<path d="M18 39 33 22l12 18 15-13 15 13 12-18 15 17-8 44-34 20-34-20-8-44Z"/><path d="m37 57 14 12-14 8m46-20L69 69l14 8M47 90l13-8 13 8"/>',
  bosses: '<path d="m60 12 13 23 27-4-10 26 18 20-27 4-11 25-20-18-26 10 4-27-23-15 24-13 2-27 25 14 24-12Z"/><circle cx="60" cy="60" r="15"/>',
  dungeons: '<path d="M18 18h30v10H28v20H18zm84 0v30H92V28H72V18zM18 102V72h10v20h20v10zm84 0H72V92h20V72h10z"/><path d="M40 40h40v10H50v20h30v10H40V60h30V50H40z"/>',
  places: '<path d="m13 90 25-44 15 23 17-34 37 55H13Z"/><path d="M60 37c-12 0-21 9-21 21 0 17 21 37 21 37s21-20 21-37c0-12-9-21-21-21Z"/><circle cx="60" cy="58" r="6"/>',
  staff: '<path d="M31 95 82 28l11 8-51 67-14 5 3-13Z"/><path d="m76 35 11 8M27 88l11 8M85 22l13 10-6 8-13-10z"/><path d="M23 107h74"/>',
};
export function categoryRuneSvg(category: RuneCategory) {
  const path = symbols[category] || symbols.games;
  return '<svg class="rune-watermark-svg" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
}
