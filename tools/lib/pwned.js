/*
 * Recherche d'un mot de passe dans les fuites connues, sans l'envoyer.
 *
 * Méthode (k-anonymat) : on calcule l'empreinte SHA-1 du mot de passe dans le
 * navigateur, on n'envoie que ses 5 premiers caractères au service
 * "Pwned Passwords" (Have I Been Pwned), qui répond avec plusieurs centaines
 * d'empreintes commençant pareil. La comparaison finale se fait ici.
 * Le service ne reçoit donc ni le mot de passe, ni son empreinte complète.
 */

const API = 'https://api.pwnedpasswords.com/range/';

export async function sha1Hex(text) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** @returns {Promise<{count: number, prefix: string, candidates: number}>} */
export async function pwnedCount(password, fetchImpl = fetch) {
  const hex = await sha1Hex(password);
  const prefix = hex.slice(0, 5), suffix = hex.slice(5);
  const options = { referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store' };
  let res;
  try {
    /* "Add-Padding" demande au service d'ajouter de fausses lignes : la taille de la réponse ne révèle rien. */
    res = await fetchImpl(API + prefix, { ...options, headers: { 'Add-Padding': 'true' } });
  } catch (e) {
    res = await fetchImpl(API + prefix, options);
  }
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const lines = (await res.text()).split('\n');
  let count = 0, candidates = 0;
  for (const line of lines) {
    const [s, c] = line.trim().split(':');
    if (!s) continue;
    const n = Number(c);
    if (n > 0) candidates++;
    if (s === suffix) count = n;
  }
  return { count, prefix, candidates };
}
