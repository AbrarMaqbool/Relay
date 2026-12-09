import { escapeHtml } from '../utils/dom.js';
import { routeUrl } from '../utils/routes.js';
import { MOCK_HOST_PROFILE } from '../mock/mock-data.js';
import { renderBrandSvg } from './brand-logo.js';
import { showToast } from './feedback.js';

/**
 * Shared Host Studio Sidebar + Mobile Drawer for Host Dashboard, Builder, and Results.
 */
export function mountHostShell({ activeNav = 'dashboard' } = {}) {
  const sidebarMount = document.getElementById('host-sidebar-mount');
  const mobileBarMount = document.getElementById('host-mobile-bar-mount');
  if (!sidebarMount || !mobileBarMount) return;

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: routeUrl('hostDashboard') },
    { key: 'sessions', label: 'Live Session', icon: 'cast_for_education', href: routeUrl('hostLive') },
    { key: 'builder', label: 'Create Session', icon: 'add_box', href: routeUrl('hostBuilder') },
    { key: 'analytics', label: 'Analytics', icon: 'bar_chart', href: routeUrl('hostResults') },
    { key: 'landing', label: 'Public Landing', icon: 'home', href: routeUrl('landing') },
  ];

  const navMarkup = navItems
    .map(
      (item) => `
      <a href="${escapeHtml(item.href)}" class="sidebar-nav-item ${activeNav === item.key ? 'is-active' : ''}" ${activeNav === item.key ? 'aria-current="page"' : ''}>
        <span class="material-symbols-outlined icon-20" aria-hidden="true">${escapeHtml(item.icon)}</span>
        <span>${escapeHtml(item.label)}</span>
      </a>`
    )
    .join('');

  const innerSidebarHtml = `
    <div class="sidebar-top">
      <a href="${escapeHtml(routeUrl('landing'))}" class="brand-link" aria-label="Relay Home">
        ${renderBrandSvg(32)}
        <div style="display:flex;flex-direction:column;">
          <span class="type-title-lg" style="line-height:1;">Relay</span>
          <span class="type-label-sm text-muted">Host Studio</span>
        </div>
      </a>
      <nav aria-label="Host Navigation" class="sidebar-nav">
        ${navMarkup}
      </nav>
    </div>
    <div class="sidebar-footer">
      <div class="host-workspace-chip">
        <div class="avatar-circle">${escapeHtml(MOCK_HOST_PROFILE.initials)}</div>
        <div style="display:flex;flex-direction:column;min-width:0;">
          <span class="type-label-lg" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(MOCK_HOST_PROFILE.label)}</span>
          <span class="type-label-md text-muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(MOCK_HOST_PROFILE.subtitle)}</span>
        </div>
      </div>
      <a href="${escapeHtml(routeUrl('landing'))}" data-host-exit class="sidebar-nav-item" style="padding-block:8px;">
        <span class="material-symbols-outlined icon-20" aria-hidden="true">logout</span>
        <span>Exit Studio</span>
      </a>
    </div>
  `;

  sidebarMount.className = 'host-sidebar';
  sidebarMount.innerHTML = innerSidebarHtml;

  mobileBarMount.className = 'host-mobile-bar';
  mobileBarMount.innerHTML = `
    <a href="${escapeHtml(routeUrl('landing'))}" class="brand-link">
      ${renderBrandSvg(26)}
      <span class="type-title-md">Relay</span>
    </a>
    <button type="button" id="host-mobile-menu-btn" class="btn-icon" aria-label="Open navigation menu" aria-expanded="false">
      <span class="material-symbols-outlined icon-20" aria-hidden="true">menu</span>
    </button>
  `;

  // Slide-over drawer for mobile/tablet widths (< 1024px)
  let drawerBackdrop = document.getElementById('host-mobile-drawer');
  if (!drawerBackdrop) {
    drawerBackdrop = document.createElement('div');
    drawerBackdrop.id = 'host-mobile-drawer';
    drawerBackdrop.className = 'mobile-drawer-backdrop';
    drawerBackdrop.setAttribute('aria-hidden', 'true');
    drawerBackdrop.innerHTML = `<div class="mobile-drawer">${innerSidebarHtml}</div>`;
    document.body.appendChild(drawerBackdrop);
  }

  const menuBtn = document.getElementById('host-mobile-menu-btn');
  const closeDrawer = () => {
    drawerBackdrop.classList.remove('is-open');
    drawerBackdrop.setAttribute('aria-hidden', 'true');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  };

  menuBtn?.addEventListener('click', () => {
    drawerBackdrop.classList.add('is-open');
    drawerBackdrop.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
  });

  drawerBackdrop.addEventListener('click', (event) => {
    if (event.target === drawerBackdrop) closeDrawer();
  });

  document.querySelectorAll('[data-host-exit]').forEach((el) => {
    el.addEventListener('click', () => {
      showToast('Returning to Relay Landing Page (UI preview)', 'info');
    });
  });
}
