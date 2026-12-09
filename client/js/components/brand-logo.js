/**
 * Canonical Relay inline SVG brand mark matching Stitch prototypes.
 */

export function renderBrandSvg(size = 32) {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#4059AD"></rect>
      <path d="M9 17.5C9 13.3579 12.3579 10 16.5 10H22" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"></path>
      <path d="M13 21.5C13 17.9101 15.9101 15 19.5 15H22" stroke="#97D8C4" stroke-width="2.5" stroke-linecap="round"></path>
      <circle cx="22" cy="10" r="2.25" fill="#F4B942"></circle>
    </svg>
  `;
}
