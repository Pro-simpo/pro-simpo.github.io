/* Thème et langue appliqués avant le premier affichage : mêmes réglages que le portfolio. */
(function () {
	var theme = null, lang = null;
	try { theme = localStorage.getItem('theme'); lang = localStorage.getItem('lang'); } catch (e) {}
	if (theme !== 'light' && theme !== 'dark') {
		var h = new Date().getHours();
		theme = (h >= 6 && h < 19) ? 'light' : 'dark';
	}
	document.documentElement.setAttribute('data-theme', theme);
	document.documentElement.lang = lang === 'fr' ? 'fr' : 'en';
})();
