/**
 * router.js — Minimal hash-based SPA router.
 *
 * Routes are matched in registration order. Supports literal routes and
 * parameterised segments (e.g. "/practice/:domain").
 *
 * Usage:
 *   import { addRoute, initRouter, navigate } from './router.js';
 *   addRoute('/', () => renderHome());
 *   addRoute('/practice/:domain', ({ domain }) => renderPractice(domain));
 *   initRouter();
 */

/** @type {Array<{ pattern: string, regex: RegExp, paramNames: string[], handler: Function }>} */
const routes = [];

/**
 * Registers a route.
 * @param {string}   pattern — e.g. '/' or '/practice/:domain'
 * @param {Function} handler — called with a params object on match
 */
export function addRoute(pattern, handler) {
  const paramNames = [];
  const regexStr = pattern
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // escape special chars
    .replace(/\\:([a-z_][a-z0-9_]*)/gi, (_, name) => {
      paramNames.push(name);
      return '([^/]+)';
    });
  routes.push({ pattern, regex: new RegExp(`^${regexStr}$`), paramNames, handler });
}

/**
 * Programmatically navigate to a route.
 * @param {string} path — e.g. '/exam' or '/practice/machine-learning'
 */
export function navigate(path) {
  window.location.hash = path;
}

/** Returns the current route path (without the leading '#'). */
export function getCurrentPath() {
  return window.location.hash.slice(1) || '/';
}

/** Dispatches the current hash to the matching route handler. */
function dispatch() {
  const path = getCurrentPath();
  for (const route of routes) {
    const match = path.match(route.regex);
    if (match) {
      const params = {};
      route.paramNames.forEach((name, i) => { params[name] = match[i + 1]; });
      route.handler(params);
      updateActiveNav(path);
      return;
    }
  }
  // Fallback: redirect to home
  navigate('/');
}

/** Highlights the active nav link by comparing the current path prefix. */
function updateActiveNav(path) {
  document.querySelectorAll('.nav-link[data-route]').forEach(a => {
    const route = a.dataset.route;
    const active = route === '/' ? path === '/' : path.startsWith(route);
    a.classList.toggle('active', active);
  });
}

/** Starts listening for hash changes and dispatches the initial route. */
export function initRouter() {
  window.addEventListener('hashchange', dispatch);
  dispatch();
}
