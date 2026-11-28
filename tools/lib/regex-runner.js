/* Lance les expressions régulières de l'atelier dans un Worker et les arrête quand elles durent trop.
   Sans Worker (navigateur ancien), le calcul se fait dans la page, comme avant. */
import { regexTest, regexReplace } from './workshop.js';

export const REGEX_TIMEOUT_MS = 2000;

/**
 * @param {{ timeoutMs?: number, makeWorker?: () => Worker }} [o] makeWorker sert aux essais
 * @returns {{ run(job): Promise<{test, replace}|{timeout:true}|{stale:true}>, stop(): void }}
 */
export function createRegexRunner(o = {}) {
  const timeoutMs = o.timeoutMs || REGEX_TIMEOUT_MS;
  const makeWorker = o.makeWorker || (() => new Worker(new URL('./regex-worker.js', import.meta.url), { type: 'module' }));
  let worker = null, seq = 0, current = null, broken = false;

  const kill = () => { if (worker) { try { worker.terminate(); } catch (e) { /* déjà arrêté */ } worker = null; } };
  const settle = value => { if (!current) return; clearTimeout(current.timer); const done = current.resolve; current = null; done(value); };
  const direct = job => { const test = regexTest(job.pattern, job.flags, job.text); return { test, replace: test.ok && job.replacement ? regexReplace(job.pattern, job.flags, job.text, job.replacement) : null }; };

  function run(job) {
    /* une nouvelle frappe remplace le calcul en cours : on arrête l'ancien au lieu de le laisser tourner */
    if (current) { kill(); settle({ stale: true }); }
    if (broken || typeof Worker === 'undefined') return Promise.resolve(direct(job));
    return new Promise(resolve => {
      const id = ++seq;
      try {
        if (!worker) {
          worker = makeWorker();
          worker.onmessage = e => { if (current && e.data && e.data.id === current.id) settle({ test: e.data.test, replace: e.data.replace }); };
          /* le Worker n'a pas pu démarrer (fichier bloqué, modules non pris en charge) : on revient au calcul direct */
          worker.onerror = e => { if (e && e.preventDefault) e.preventDefault(); broken = true; kill(); const j = current && current.job; if (j) settle(direct(j)); };
        }
        current = { id, job, resolve, timer: setTimeout(() => { kill(); settle({ timeout: true }); }, timeoutMs) };
        worker.postMessage({ id, ...job });
      } catch (e) {
        broken = true; kill(); current = null;
        resolve(direct(job));
      }
    });
  }
  return { run, stop() { kill(); settle({ stale: true }); } };
}
