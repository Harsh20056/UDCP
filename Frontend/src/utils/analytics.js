import { ENV } from '../config/env.js';

// Google Analytics: counts visits and logins, only after the visitor agrees.
// Never pass names, emails, search words or anything typed into a form to these functions.
const CHOICE_KEY = 'udcp_analytics';
const RECORD_ID = /[0-9a-f]{8}-[0-9a-f-]{27}/gi;

const listeners = new Set();
let started = false;
let currentPath = null;

// Google's script expects the arguments object itself, not an array
function gtag() {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(arguments);
}

function readChoice() {
  try {
    return localStorage.getItem(CHOICE_KEY);
  } catch {
    return 'no'; // no storage: don't ask on every page
  }
}

let choice = ENV.GA_ID ? readChoice() : 'no';
const agreed = () => choice === 'yes';

function sendPage() {
  if (currentPath === null) return;
  // Used by every later event too, so the real address is never sent
  gtag('set', { page_location: window.location.origin + currentPath });
  gtag('event', 'page_view');
}

// The page before this one, without its search words and record ids
function previousSite() {
  try {
    return `${new URL(document.referrer).origin}/`;
  } catch {
    return '';
  }
}

function start() {
  window[`ga-disable-${ENV.GA_ID}`] = false;
  if (!started) {
    started = true;
    gtag('js', new Date());
    gtag('set', { page_location: window.location.origin + (currentPath ?? '/'), page_referrer: previousSite() });
    gtag('config', ENV.GA_ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ENV.GA_ID}`;
    document.head.appendChild(script);
  }
  sendPage();
}

/** Counts a page. Record ids become ":id", and the search part of the address is left out. */
export function trackPage(pathname) {
  const path = pathname.replace(RECORD_ID, ':id');
  if (path === currentPath) return;
  currentPath = path;
  if (!agreed()) return;
  if (started) sendPage();
  else start();
}

export function trackEvent(name, details) {
  if (agreed() && started) gtag('event', name, details);
}

export const analyticsChoice = {
  enabled: Boolean(ENV.GA_ID),
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => choice,
  /** 'yes', 'no', or null to ask again */
  set(next) {
    choice = next;
    try {
      if (next) localStorage.setItem(CHOICE_KEY, next);
      else localStorage.removeItem(CHOICE_KEY);
    } catch {
      // Not remembered: they are asked again next time
    }
    if (next === 'yes') {
      start();
    } else {
      window[`ga-disable-${ENV.GA_ID}`] = true;
      for (const cookie of document.cookie.split('; ')) {
        const name = cookie.split('=')[0];
        if (name.startsWith('_ga')) document.cookie = `${name}=; Max-Age=0; path=/`;
      }
    }
    listeners.forEach((listener) => listener());
  },
};
