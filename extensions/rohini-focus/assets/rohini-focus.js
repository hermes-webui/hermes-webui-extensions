(() => {
  'use strict';

  if (window.__hermesRohiniFocusSkinLoaded) return;
  window.__hermesRohiniFocusSkinLoaded = true;

  const SKINS = [
    {
      name: 'Rohini Vellum',
      value: 'rohini-vellum',
      label: 'Rohini Vellum',
      scheme: 'light',
      colors: ['#A86814', '#F6F2E8', '#1E1B16'],
      tokens: {
        '--bg': '#F6F2E8',
        '--sidebar': '#EFE9DA',
        '--sidebar-text': '#1E1B16',
        '--surface': '#E9E2D0',
        '--surface2': '#E2DAC5',
        '--surface-subtle': '#EDE6D6',
        '--text': '#1E1B16',
        '--text2': '#4D463B',
        '--muted': '#665E50',
        '--accent': '#A86814',
        '--accent2': '#8C540C',
        '--accent-hover': '#8C540C',
        '--accent-text': '#8C540C',
        '--accent-contrast': '#FFFDF8',
        '--accent-bg': 'rgba(168,104,20,0.08)',
        '--accent-bg-strong': 'rgba(168,104,20,0.15)',
        '--accent-rgb': '168, 104, 20',
        '--border': '#D9D0BD',
        '--border2': 'rgba(30,27,22,0.16)',
        '--hover-bg': 'rgba(30,27,22,0.045)',
        '--code-bg': '#EDE6D6',
        '--code-text': '#7E4B0A',
        '--user-bubble': '#EDE6D6',
        '--assistant-bubble': '#E9E2D0',
        '--success': '#2D6A4F',
        '--warning': '#B7791F',
        '--danger': '#B44334',
        '--info': '#A86814',
        '--link': '#8C540C'
      }
    },
    {
      name: 'Tapas Obsidian',
      value: 'tapas-obsidian',
      label: 'Tapas Obsidian',
      scheme: 'dark',
      colors: ['#CFA052', '#151412', '#EAE2D3'],
      tokens: {
        '--bg': '#151412',
        '--sidebar': '#1A1815',
        '--sidebar-text': '#EAE2D3',
        '--surface': '#211E1A',
        '--surface2': '#2A2621',
        '--surface-subtle': '#1E1B17',
        '--text': '#EAE2D3',
        '--text2': '#CFC5B4',
        '--muted': '#9B9283',
        '--accent': '#CFA052',
        '--accent2': '#DFB66E',
        '--accent-hover': '#DFB66E',
        '--accent-text': '#E2BC7A',
        '--accent-contrast': '#151412',
        '--accent-bg': 'rgba(207,160,82,0.09)',
        '--accent-bg-strong': 'rgba(207,160,82,0.16)',
        '--accent-rgb': '207, 160, 82',
        '--border': '#2D2923',
        '--border2': 'rgba(234,226,211,0.14)',
        '--hover-bg': 'rgba(255,255,255,0.045)',
        '--code-bg': '#12110F',
        '--code-text': '#E2BC7A',
        '--user-bubble': '#211E1A',
        '--assistant-bubble': '#1A1815',
        '--success': '#6EA882',
        '--warning': '#D4A14D',
        '--danger': '#D67162',
        '--info': '#CFA052',
        '--link': '#E2BC7A'
      }
    }
  ];

  function registerAll() {
    if (typeof window.registerHermesSkin !== 'function') return false;
    for (const skin of SKINS) window.registerHermesSkin(skin);
    return true;
  }

  if (!registerAll()) {
    window.addEventListener('DOMContentLoaded', registerAll, { once: true });
  }
})();
