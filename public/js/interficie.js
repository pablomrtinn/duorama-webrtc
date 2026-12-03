//  Mida de les càmeres i panells laterals (temps real, comparativa, dispositius)

let pestanyaMobil = 'live';
function esPantallaPetita() {
	return window.innerWidth <= 820;
}

// Calcula la mida dels vídeos segons els panells oberts.
function ajustaVideos() {
	if (pantallaTrucada.hidden) {
		return;
	}
	if (esPantallaPetita()) {
		pantallaTrucada.style.removeProperty('--mida-targeta');
		return;
	}
	const cameresVisibles = targetaAltre.hidden ? 1 : 2;
	// Llegim l’amplada del CSS, que canvia segons la pantalla.
	const estils = getComputedStyle(pantallaTrucada);
	let ampleDades = 0;
	if (panellDades.classList.contains('obert')) {
		ampleDades = parseFloat(estils.getPropertyValue('--ample-panell-dades')) + 16;
	}
	let ampleComparativa = 0;
	if (panellComparativa.classList.contains('obert')) {
		ampleComparativa = parseFloat(estils.getPropertyValue('--ample-panell-comparativa')) + 16;
	}
	const amplePanells = ampleDades + ampleComparativa;
	const ampleCentral = pantallaTrucada.clientWidth - amplePanells - 16;
	const alcadaCapcalera = capcaleraTrucada.offsetHeight || 40;
	const alcadaPeu = peuTrucada.offsetHeight || 88;
	const alcadaDisponible = pantallaTrucada.clientHeight - alcadaCapcalera - alcadaPeu - 64;
	const espaiCameres = cameresVisibles === 2 ? 18 : 0;
	const ampleCamera = Math.floor((ampleCentral - espaiCameres) / cameresVisibles);
	const midaTargeta = Math.max(240, Math.min(640, alcadaDisponible, ampleCamera));
	pantallaTrucada.style.setProperty('--mida-targeta', `${midaTargeta}px`);
}

function redibuixaGrafics() {
	if (panellDades.classList.contains('obert')) {
		dibuixaGraficVideo();
		dibuixaGraficAudio();
	}
	if (panellComparativa.classList.contains('obert')) {
		dibuixaComparativa();
	}
}

function tancaMenuDispositius() {
	menuDispositius.hidden = true;
	botoDispositius.classList.remove('actiu');
}

function hiHaPanellObert() {
	return panellDades.classList.contains('obert') || panellComparativa.classList.contains('obert');
}

// Obre o tanca els panells d’estadístiques.
function mostraPanellsDades(esObert) {
	if (esObert) {
		tancaMenuDispositius();
	}
	const mobil = esPantallaPetita();
	const obrirDades = esObert && (!mobil || pestanyaMobil === 'live');
	const obrirComparativa = esObert && (!mobil || pestanyaMobil === 'compare');
	panellDades.classList.toggle('obert', obrirDades);
	panellDades.setAttribute('aria-hidden', String(!obrirDades));
	panellDirecte.tabIndex = obrirDades ? 0 : -1;
	panellComparativa.classList.toggle('obert', obrirComparativa);
	panellComparativa.setAttribute('aria-hidden', String(!obrirComparativa));
	botoDades.classList.toggle('actiu', esObert);
	ajustaVideos();
	if (esObert) {
		redibuixaGrafics();
		setTimeout(redibuixaGrafics, 300);
	}
}

function canviaPestanya(nomPestanya) {
	pestanyaMobil = nomPestanya === 'compare' ? 'compare' : 'live';
	panellDades.classList.add('canviant-pestanya');
	panellComparativa.classList.add('canviant-pestanya');
	mostraPanellsDades(true);
	requestAnimationFrame(() => {
		panellDades.classList.remove('canviant-pestanya');
		panellComparativa.classList.remove('canviant-pestanya');
	});
}

function mostraPerfil() {
	const nomPerfil = PERFILS_NETEM[perfilActiu]?.nom || 'Fibra';
	const estat = dadesEnPausa ? 'PAUSAT' : 'En directe';
	const text = `Perfil: ${nomPerfil} · ${estat}`;
	textPerfilDirecte.textContent = text;
	textPerfilDirecte.classList.toggle('en-pausa', dadesEnPausa);
	textPerfilProva.textContent = text;
	textPerfilProva.classList.toggle('en-pausa', dadesEnPausa);
}

// Pausa o reprèn la recollida de dades.
function posaDadesEnPausa(enPausa) {
	dadesEnPausa = enPausa;
	botoPausa.classList.toggle('pausat', enPausa);
	iconaPausa.hidden = enPausa;
	iconaReprendre.hidden = !enPausa;
	if (enPausa) {
		textPausa.textContent = 'Continuar';
		botoPausa.title = 'Continuar registrant estadístiques';
	} else {
		textPausa.textContent = 'Pausar';
		botoPausa.title = 'Pausar estadístiques per canviar de perfil netem.sh';
	}
	avisPausa.hidden = !enPausa;
	if (!enPausa) {
		reiniciaComptadors();
	}
	mostraPerfil();
}

botoPausa.addEventListener('click', () => {
	posaDadesEnPausa(!dadesEnPausa);
});
botoDades.addEventListener('click', () => {
	mostraPanellsDades(!hiHaPanellObert());
});
for (const boto of pestanyesMobil) {
	boto.addEventListener('click', () => {
		canviaPestanya(boto.dataset.pestanyaMobil);
	});
}

for (const boto of [botoTancarDades, botoTancarComparativa]) {
	boto.addEventListener('click', () => mostraPanellsDades(false));
}
window.addEventListener('resize', () => {
	if (hiHaPanellObert()) {
		mostraPanellsDades(true);
	}
});
panellDades.addEventListener('transitionend', esdeveniment => {
	if (esdeveniment.propertyName === 'width' && panellDades.classList.contains('obert')) {
		redibuixaGrafics();
	}
});
panellComparativa.addEventListener('transitionend', esdeveniment => {
	if (esdeveniment.propertyName === 'width' && panellComparativa.classList.contains('obert')) {
		dibuixaComparativa();
	}
});

// Bafarades de les estadístiques
// Qualsevol element amb data-ajuda (i opcionalment data-titol-ajuda) mostra una bafarada
// explicativa en passar-hi el ratolí o en enfocar-lo amb el teclat / tocar-lo al mòbil.

const caixaAjuda = document.createElement('div');
caixaAjuda.className = 'ajuda-dada';
caixaAjuda.setAttribute('role', 'tooltip');
caixaAjuda.hidden = true;
document.body.appendChild(caixaAjuda);
function mostraAjuda(objectiu) {
	const text = objectiu.dataset.ajuda;
	if (!text) {
		return;
	}
	caixaAjuda.innerHTML = '';
	if (objectiu.dataset.titolAjuda) {
		const titol = document.createElement('strong');
		titol.textContent = objectiu.dataset.titolAjuda;
		caixaAjuda.appendChild(titol);
	}
	caixaAjuda.appendChild(document.createTextNode(text));
	caixaAjuda.hidden = false;

	// Es col·loca sota l'element; si no hi cap, a sobre. Sempre dins de la pantalla.
	const marge = 8;
	const rectangleObjectiu = objectiu.getBoundingClientRect();
	const rectangleAjuda = caixaAjuda.getBoundingClientRect();
	let esquerra = rectangleObjectiu.left + rectangleObjectiu.width / 2 - rectangleAjuda.width / 2;
	esquerra = Math.max(marge, Math.min(esquerra, window.innerWidth - rectangleAjuda.width - marge));
	let dalt = rectangleObjectiu.bottom + marge;
	if (dalt + rectangleAjuda.height > window.innerHeight - marge) {
		dalt = Math.max(marge, rectangleObjectiu.top - rectangleAjuda.height - marge);
	}
	caixaAjuda.style.left = `${esquerra}px`;
	caixaAjuda.style.top = `${dalt}px`;
}

function amagaAjuda() {
	caixaAjuda.hidden = true;
}

function mostraAjudaDeLElement(esdeveniment) {
	const objectiu = esdeveniment.target.closest('[data-ajuda]');
	if (objectiu) {
		mostraAjuda(objectiu);
	}
}
document.addEventListener('mouseover', mostraAjudaDeLElement);
document.addEventListener('mouseout', esdeveniment => {
	if (esdeveniment.target.closest('[data-ajuda]')) {
		amagaAjuda();
	}
});
document.addEventListener('focusin', mostraAjudaDeLElement);
document.addEventListener('focusout', amagaAjuda);
document.addEventListener('keydown', esdeveniment => {
	if (esdeveniment.key === 'Escape') {
		amagaAjuda();
	}
});
window.addEventListener('scroll', amagaAjuda, true);
window.addEventListener('resize', amagaAjuda);
