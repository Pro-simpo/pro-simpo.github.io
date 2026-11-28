/* Exécute une expression régulière hors de la page (Web Worker). Un motif coûteux, par exemple (a+)+$ sur une longue
   suite de « a », peut demander des minutes : ici la page reste utilisable et peut arrêter le calcul.
   Message reçu : { id, pattern, flags, text, replacement } ; réponse : { id, test, replace }. */
import { regexTest, regexReplace } from './workshop.js';

self.onmessage = e => {
  const { id, pattern, flags, text, replacement } = e.data || {};
  const test = regexTest(String(pattern || ''), String(flags || ''), String(text || ''));
  const replace = test.ok && replacement ? regexReplace(String(pattern), String(flags || ''), String(text || ''), String(replacement)) : null;
  self.postMessage({ id, test, replace });
};
