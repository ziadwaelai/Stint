// Page-side helpers for the optional AI features. The API key and the Gemini calls live in the main process.
import { useEffect, useState } from 'react';
import { api } from './lib.js';

// AI-sorted categories, shared by every screen that shows activity.
let cache = null;
const listeners = new Set();
const publish = (next) => {
  cache = next || {};
  listeners.forEach((l) => l(cache));
};

export function useAiCategories() {
  const [cats, setCats] = useState(cache || {});
  useEffect(() => {
    listeners.add(setCats);
    if (!cache) api.aiCategories().then(publish);
    return () => listeners.delete(setCats);
  }, []);
  return cats;
}

export async function loadAiCategories() {
  if (!cache) publish(await api.aiCategories());
  return cache;
}

export function forgetAiCategories() {
  publish({});
}

let inflight = null;
/**
 * Sends apps and sites that no rule recognises (and that you used for at least a minute) to the AI, once each.
 * `apps` comes from analyze(). Returns the updated categories, or null when nothing was sent.
 */
export async function classifyUnknown(apps) {
  if (inflight) return inflight;
  const known = cache || {};
  const items = apps
    .filter((g) => g.source === 'unknown' && g.ms >= 60000 && !known[g.key])
    .map((g) => ({ key: g.key, browser: g.browser }));
  if (!items.length) return null;
  const status = await api.aiStatus();
  if (!status.enabled) return null;
  inflight = api
    .aiClassify(items)
    .then((res) => {
      if (res && !res.error) publish(res);
      return res;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function useAiStatus() {
  const [status, setStatus] = useState(null);
  const refresh = () => api.aiStatus().then(setStatus);
  useEffect(() => {
    refresh();
  }, []);
  return [status, setStatus, refresh];
}
