//  Paràmetres d'URL (?room=...), avatars i colors exclusius del lobby

const salaEnllac = new URLSearchParams(window.location.search).get('room');
if (salaEnllac && salaEnllac.trim()) {
	campSala.value = salaEnllac.trim();
	window.addEventListener('DOMContentLoaded', () => campNom.focus());
}

function posaSalaEnllac(idSala) {
	const url = new URL(window.location.href);
	if (idSala) {
		url.searchParams.set('room', idSala);
	} else {
		url.searchParams.delete('room');
	}
	window.history.replaceState({}, '', url);
}

function colorDelText(colorFons) {
	if (colorFons === '#fbbc04' || colorFons === '#24c1e0') {
		return '#202124';
	}
	return '#ffffff';
}

function mostraAvatar(elementInicial, nom, color) {
	const primeraLletra = (nom || '?').trim().charAt(0).toUpperCase();
	elementInicial.textContent = primeraLletra;
	elementInicial.style.backgroundColor = color;
	elementInicial.style.color = colorDelText(color);
}

function mostraNomsDades() {
	const textMeu = nomMeu || campNom.value.trim() || 'Tu';
	const textAltre = nomAltre || 'Altre';
	const colorVisibleAltre = nomAltre ? colorAltre : '#5f6368';
	targetaDadesMeves.style.setProperty('--color-persona', colorMeu);
	puntDadesMeves.style.backgroundColor = colorMeu;
	nomDadesMeves.textContent = textMeu;
	targetaDadesAltre.style.setProperty('--color-persona', colorVisibleAltre);
	puntDadesAltre.style.backgroundColor = colorVisibleAltre;
	nomDadesAltre.textContent = nomAltre || 'Esperant...';
	puntVideoMeu.style.backgroundColor = colorMeu;
	textVideoMeu.textContent = textMeu;
	puntVideoAltre.style.backgroundColor = colorVisibleAltre;
	textVideoAltre.textContent = textAltre;
	puntAudioMeu.style.backgroundColor = colorMeu;
	textAudioMeu.textContent = textMeu;
	puntAudioAltre.style.backgroundColor = colorVisibleAltre;
	textAudioAltre.textContent = textAltre;
}

function triaColor(color, forcar = false) {
	if (!forcar && colorsUsats.includes(color)) {
		return;
	}
	colorMeu = color;
	const nomVisible = campNom.value.trim() || 'Tu';
	mostraAvatar(inicialPrevia, nomVisible, color);
	mostraAvatar(inicialMeva, nomMeu || nomVisible, color);
	targetaPrevia.style.setProperty('--color-parlant', color);
	targetaMeva.style.setProperty('--color-parlant', color);
	for (const boto of selectorColor.querySelectorAll('.mostra-color')) {
		boto.classList.toggle('triat', boto.dataset.color === color);
	}
	mostraNomsDades();
}

function marcaColorsUsats(colors) {
	colorsUsats = Array.isArray(colors) ? colors : [];
	for (const boto of selectorColor.querySelectorAll('.mostra-color')) {
		const estaOcupat = colorsUsats.includes(boto.dataset.color);
		boto.classList.toggle('ocupat', estaOcupat);
		boto.disabled = estaOcupat;
	}
	if (colorsUsats.includes(colorMeu)) {
		const primerLliure = COLORS_PERFIL.find(color => !colorsUsats.includes(color));
		if (primerLliure) {
			triaColor(primerLliure, true);
		}
	}
}

function demanaColors() {
	if (pantallaEntrada.hidden || salaMeva) {
		return;
	}
	const idSala = campSala.value.trim();
	if (!idSala) {
		marcaColorsUsats([]);
		return;
	}
	client.emit('get-room-colors', idSala);
}
COLORS_PERFIL.forEach(color => {
	const boto = document.createElement('button');
	boto.type = 'button';
	boto.className = 'mostra-color';
	boto.dataset.color = color;
	boto.style.backgroundColor = color;
	boto.addEventListener('click', () => triaColor(color));
	selectorColor.appendChild(boto);
});
triaColor(colorMeu, true);
demanaColors();
client.on('connect', demanaColors);
client.on('room-colors', ({
	roomId: idSala,
	takenColors: colorsOcupats
}) => {
	if (pantallaEntrada.hidden || salaMeva) {
		return;
	}
	const salaEscrita = campSala.value.trim();
	if (salaEscrita && idSala === salaEscrita) {
		marcaColorsUsats(colorsOcupats);
	}
});
campSala.addEventListener('input', () => {
	marcaColorsUsats([]);
	clearTimeout(temporitzadorColorsSala);
	temporitzadorColorsSala = setTimeout(demanaColors, 140);
});
campSala.addEventListener('change', demanaColors);
campNom.addEventListener('input', () => {
	const nomVisible = campNom.value.trim() || 'Tu';
	nomPrevi.textContent = nomVisible;
	mostraAvatar(inicialPrevia, nomVisible, colorMeu);
	mostraNomsDades();
});

//  Entrar a la sala, compartir l'enllaç i estat del participant remot

// Quan algú marxa, deixem acabar l’animació abans d’amagar la seva targeta.
function mostraVistaIndividual(esSol, immediat = false) {
	clearTimeout(temporitzadorAmagaParticipant);
	temporitzadorAmagaParticipant = null;
	textParticipants.textContent = esSol ? '1/2' : '2/2';

	function actualitzaTargetes() {
		videosTrucada.classList.toggle('individual', esSol);
		targetaAltre.classList.remove('sortint');
		targetaAltre.hidden = esSol;
		temporitzadorAmagaParticipant = null;
		ajustaVideos();
		setTimeout(redibuixaGrafics, 300);
	}

	if (esSol && !immediat && !targetaAltre.hidden) {
		targetaAltre.classList.add('sortint');
		temporitzadorAmagaParticipant = setTimeout(actualitzaTargetes, 180);
	} else {
		actualitzaTargetes();
	}
}

// Valida les dades i demana entrar a la sala.
function demanaEntrar() {
	const idSala = campSala.value.trim();
	const nom = campNom.value.trim();
	if (!idSala || !nom) {
		textEstat.textContent = 'Introdueix el codi de la reunió i el teu nom.';
		if (!idSala) {
			campSala.focus();
		} else {
			campNom.focus();
		}
		return;
	}
	salaMeva = idSala;
	nomMeu = nom;
	botoEntrar.disabled = true;
	client.emit('join-room', {
		roomId: idSala,
		name: nom,
		color: colorMeu,
		...estatDispositius()
	});
}

formulariSala.addEventListener('submit', esdeveniment => {
	esdeveniment.preventDefault();
	demanaEntrar();
});
botoCopiarSala.addEventListener('click', async () => {
	if (!salaMeva) {
		return;
	}
	const enllacSala = new URL(window.location.href);
	enllacSala.searchParams.set('room', salaMeva);
	await navigator.clipboard.writeText(enllacSala.toString());
	botoCopiarSala.classList.add('copiat');
	missatgeCopia.textContent = 'Enllaç copiat!';
	setTimeout(() => {
		botoCopiarSala.classList.remove('copiat');
		missatgeCopia.textContent = 'Copiar';
	}, 2000);
});
botoDispositius.addEventListener('click', esdeveniment => {
	esdeveniment.stopPropagation();
	const estaObrint = menuDispositius.hidden;
	menuDispositius.hidden = !estaObrint;
	botoDispositius.classList.toggle('actiu', estaObrint);
});
document.addEventListener('click', esdeveniment => {
	if (!menuDispositius.hidden && !menuDispositius.contains(esdeveniment.target) && !botoDispositius.contains(esdeveniment.target)) {
		tancaMenuDispositius();
	}
});
function mostraEstatAltre({
	cameraEnabled: cameraActiva,
	micEnabled: microActiu
}) {
	if (typeof cameraActiva === 'boolean') {
		avatarAltre.classList.toggle('amagat', cameraActiva);
	}
	if (typeof microActiu === 'boolean') {
		altreSilenciat = !microActiu;
		mostraIconaSilenci(iconaSilenciAltre, altreSilenciat);
		if (altreSilenciat) {
			targetaAltre.classList.remove('parlant');
		}
	}
}

function mostraAltreUsuari(usuari) {
	if (!usuari) {
		return;
	}
	if (usuari.id) {
		idParticipantRemot = usuari.id;
	}
	if (usuari.name) {
		nomAltre = usuari.name;
		textNomAltre.textContent = usuari.name;
	}
	if (usuari.color) {
		colorAltre = usuari.color;
	}
	const nomVisible = nomAltre || 'Participant';
	const colorVisible = colorAltre || '#34a853';
	mostraAvatar(inicialAltre, nomVisible, colorVisible);
	targetaAltre.style.setProperty('--color-parlant', colorVisible);
	mostraNomsDades();
	redibuixaGrafics();
	mostraEstatAltre(usuari);
}
client.on('room-joined', dades => {
	// Les versions anteriors del servidor enviaven només el codi de la sala.
	const sala = typeof dades === 'string' ? { roomId: dades } : dades;
	const idSala = sala.roomId;
	const colorUsuari = sala.color || colorMeu;
	const companySala = sala.existingUser;

	salaMeva = idSala;
	colorsUsats = colorsUsats.filter(color => color !== colorUsuari);
	triaColor(colorUsuari, true);
	posaSalaEnllac(idSala);
	textNomMeu.textContent = nomMeu;
	nomSalaTrucada.textContent = idSala;
	mostraNomsDades();
	videoMeu.srcObject = fluxMeu;
	videoMeu.play().catch(() => {});
	document.body.classList.add('en-trucada');
	pantallaEntrada.hidden = true;
	pantallaTrucada.hidden = false;
	if (companySala) {
		mostraVistaIndividual(false);
		mostraAltreUsuari(companySala);
		textTrucada.textContent = `Connectant amb ${companySala.name}...`;
	} else {
		mostraVistaIndividual(true, true);
		textTrucada.textContent = 'Esperant un participant...';
	}
	ajustaVideos();
	actualitzaEstatDispositius();
	iniciaDades();
	redibuixaGrafics();
});

//  Penjar la trucada i netejar l'estat

function reiniciaEntrada() {
	salaMeva = null;
	nomMeu = null;
	botoEntrar.disabled = false;
}

function reiniciaTaxes(taxaVideo, infoVideo, taxaAudio, infoAudio) {
	taxaVideo.textContent = '0 kbps';
	infoVideo.textContent = '--';
	taxaAudio.textContent = '0 kbps';
	infoAudio.textContent = '--';
}

// Neteja les dades del participant remot.
function netejaAltreUsuari(immediat = false) {
	tancaConnexio();
	idParticipantRemot = null;
	nomAltre = null;
	colorAltre = '#5f6368';
	fluxAltre = new MediaStream();
	videoAltre.srcObject = null;
	textNomAltre.textContent = 'Participant';
	avatarAltre.classList.remove('amagat');
	mostraIconaSilenci(iconaSilenciAltre, false);
	targetaAltre.classList.remove('parlant');
	mostraAvatar(inicialAltre, 'Participant', '#4285f4');
	reiniciaTaxes(taxaVideoAltre, infoVideoAltre, taxaAudioAltre, infoAudioAltre);
	mostraNomsDades();
	mostraVistaIndividual(true, immediat);
}

botoPenjar.addEventListener('click', () => {
	if (salaMeva) {
		client.emit('leave-room', salaMeva);
	} else {
		client.emit('leave-room');
	}
	netejaAltreUsuari(true);
	aturaDades();
	posaDadesEnPausa(false);
	reiniciaEntrada();
	posaSalaEnllac(null);
	reiniciaTaxes(taxaVideoMeva, infoVideoMeu, taxaAudioMeva, infoAudioMeu);
	textRtt.textContent = '-- ms';
	textJitter.textContent = '-- ms';
	textPerdua.textContent = '0.0 %';
	reiniciaQualitat();
	videoMeu.srcObject = null;
	videoPrevi.srcObject = fluxMeu;
	videoPrevi.play().catch(() => {});
	mostraPanellsDades(false);
	tancaMenuDispositius();
	document.body.classList.remove('en-trucada');
	pantallaTrucada.hidden = true;
	pantallaEntrada.hidden = false;
	textEstat.textContent = 'Has sortit de la reunió.';
	marcaColorsUsats([]);
	triaColor(colorMeu, true);
	demanaColors();
});
client.on('user-left', dades => {
	let idSortida;
	if (typeof dades === 'object' && dades !== null) {
		idSortida = dades.id;
	} else {
		idSortida = dades;
	}
	if (idSortida && idParticipantRemot && idSortida !== idParticipantRemot) {
		return;
	}
	netejaAltreUsuari(false);
	textTrucada.textContent = 'L’altre participant ha abandonat la reunió.';
});
function mostraErrorEntrada(missatge) {
	reiniciaEntrada();
	textEstat.textContent = missatge;
	demanaColors();
}

client.on('room-full', () => {
	mostraErrorEntrada('La sala ja està plena.');
});
client.on('name-taken', () => {
	mostraErrorEntrada('Ja hi ha un participant amb aquest nom a la reunió. Tria’n un altre.');
});
