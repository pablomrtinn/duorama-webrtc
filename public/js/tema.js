const selectorTema = document.getElementById('selectorTema');
const temaInicial = document.documentElement.dataset.tema || 'nit';
selectorTema.querySelector(`input[value="${temaInicial}"]`).checked = true;

selectorTema.addEventListener('change', esdeveniment => {
	const tema = esdeveniment.target.value;
	document.documentElement.dataset.tema = tema;
	try {
		localStorage.setItem('tema-videotrucada', tema);
	} catch {
		// El tema es pot canviar igualment durant la visita.
	}
	redibuixaGrafics();
});
