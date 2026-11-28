/*
 * Mesure d'audience (Google Analytics), comme sur le reste du portfolio.
 * Seules les visites de la page sont comptées. Ce que vous tapez ou chargez dans
 * les outils n'est jamais transmis : ces données ne quittent pas votre navigateur.
 *
 * Rien n'est compté quand la page est ouverte en local (développement), sauf avec « ?ga=1 ».
 */
(function () {
	/* Un lien de secret porte sa clé après le « # » (tools.html#secret/<id>/<clé>). La clé ne doit apparaître
	   dans aucune adresse envoyée à la mesure d'audience, ni rester dans l'historique : on la retire de l'adresse
	   AVANT que gtag ne charge, et on la garde en mémoire pour l'outil (window.__tbSecretKey). */
	function cacherCle() {
		var m = /^#secret\/([0-9a-f-]{36})\/([A-Za-z0-9_-]{43})$/.exec(location.hash);
		if (!m) return;
		window.__tbSecretKey = m[2];
		try { history.replaceState(history.state, '', location.pathname + location.search + '#secret/' + m[1]); } catch (e) { /* adresse inchangée */ }
	}
	cacherCle();
	window.addEventListener('hashchange', cacherCle);
	/* Adresse comptée : la page et l'outil seulement, jamais ce qui suit l'outil. */
	function adresse() { return location.origin + location.pathname + location.search + (location.hash ? '#' + location.hash.slice(1).split('/')[0] : ''); }

	var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]ga=1(&|$)/.test(location.search);
	window.dataLayer = window.dataLayer || [];
	window.gtag = function () { window.dataLayer.push(arguments); };
	if (local) return;
	window.gtag('js', new Date());
	window.gtag('config', 'G-1Z1YVG6X37', { page_location: adresse() });
})();
