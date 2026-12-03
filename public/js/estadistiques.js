// Cada segon comparem els comptadors de WebRTC amb els de la mostra anterior.
let temporitzadorDades = null;
let dadesEnPausa = false;
let mostraAnterior = creaMostraBuida();
let instantMostraAnterior = 0;
let puntsGrafic = [];
let perfilActiu = 'off';
let mesuraVisible = 'videoMeu';
let dadesPerfils = creaDadesPerfils();

function horaActual() {
	const ara = new Date();
	return `${String(ara.getHours()).padStart(2, '0')}:${String(ara.getMinutes()).padStart(2, '0')}:${String(ara.getSeconds()).padStart(2, '0')}`;
}

// ---------- Color de qualitat de RTT / Jitter / Pèrdua ----------
// Verd = bo, groc = just, vermell = dolent, gris = sense dades.

function mostraQualitat(elementValor, valor, limitBo, limitAcceptable) {
	const cella = elementValor.closest('.cella-xarxa');
	if (!cella) {
		return;
	}
	if (valor === null || Number.isNaN(valor)) {
		cella.dataset.qualitat = 'none';
	} else if (valor < limitBo) {
		cella.dataset.qualitat = 'good';
	} else if (valor < limitAcceptable) {
		cella.dataset.qualitat = 'ok';
	} else {
		cella.dataset.qualitat = 'bad';
	}
}

function reiniciaQualitat() {
	for (const element of [textRtt, textJitter, textPerdua]) {
		mostraQualitat(element, null, 0, 0);
	}
}

function formataTemps(millisegons) {
	if (millisegons === null || Number.isNaN(millisegons)) {
		return '-- ms';
	}
	if (millisegons < 10) {
		return `${millisegons.toFixed(1)} ms`;
	}
	return `${Math.round(millisegons)} ms`;
}

function formataCodec(còdec) {
	if (!còdec || !còdec.mimeType) {
		return '';
	}
	const nomCurt = còdec.mimeType.split('/')[1] || còdec.mimeType;
	if (còdec.mimeType.startsWith('audio/') && còdec.clockRate) {
		return `${nomCurt} · ${Math.round(còdec.clockRate / 1000)} kHz`;
	}
	return nomCurt;
}

function reiniciaComptadors() {
	mostraAnterior = creaMostraBuida();
	instantMostraAnterior = performance.now();
}

// "1280x720 · 30fps · VP8" a partir d'un informe de vídeo
function infoDelVideo(informe, còdecs) {
	const fps = Math.round(informe.framesPerSecond || 0);
	let resolucio = '';
	if (informe.frameWidth && informe.frameHeight) {
		resolucio = `${informe.frameWidth}x${informe.frameHeight} · ${fps}fps`;
	} else if (fps > 0) {
		resolucio = `${fps} fps`;
	}
	const còdec = formataCodec(còdecs.get(informe.codecId));
	return [resolucio, còdec].filter(Boolean).join(' · ');
}

// Suma un informe RTP (de vídeo o d'àudio) a les dades d'un dels dos costats
function sumaInformeRtp(costat, informe, bytes, paquets, còdecs) {
	if (informe.kind === 'video') {
		costat.bytesVideo += bytes;
		costat.detallsVideo = infoDelVideo(informe, còdecs);
	} else if (informe.kind === 'audio') {
		costat.bytesAudio += bytes;
		costat.paquetsAudio += paquets;
		if (còdecs.has(informe.codecId)) {
			costat.codecAudio = formataCodec(còdecs.get(informe.codecId));
		}
	}
}

function creaComptadorsParticipant() {
	return { bytesVideo: 0, bytesAudio: 0, paquetsAudio: 0, detallsVideo: '', codecAudio: '' };
}

function creaMostraBuida() {
	return {
		enviat: creaComptadorsParticipant(),
		rebut: creaComptadorsParticipant(),
		rtt: null,
		jitter: null,
		perduaRemota: null,
		paquetsTotals: 0,
		paquetsPerduts: 0
	};
}

// Primer identifiquem els còdecs. Els informes RTP els referencien pel seu ID.
function llegeixDades(estadistiques) {
	const mostra = creaMostraBuida();
	const còdecs = new Map();
	for (const informe of estadistiques.values()) {
		if (informe.type === 'codec') {
			còdecs.set(informe.id, informe);
		}
	}
	for (const informe of estadistiques.values()) {
		const esParellaActiva = informe.nominated || informe.selected || informe.state === 'succeeded';
		if (informe.type === 'candidate-pair' && esParellaActiva && typeof informe.currentRoundTripTime === 'number') {
			mostra.rtt = informe.currentRoundTripTime * 1000;
		}
		if (informe.type === 'outbound-rtp') {
			sumaInformeRtp(mostra.enviat, informe, informe.bytesSent || 0, informe.packetsSent || 0, còdecs);
		}
		if (informe.type === 'inbound-rtp') {
			mostra.paquetsPerduts += informe.packetsLost || 0;
			mostra.paquetsTotals += (informe.packetsReceived || 0) + (informe.packetsLost || 0);
			if (typeof informe.jitter === 'number') {
				mostra.jitter = informe.jitter * 1000;
			}
			sumaInformeRtp(mostra.rebut, informe, informe.bytesReceived || 0, informe.packetsReceived || 0, còdecs);
		}
		if (informe.type === 'remote-inbound-rtp') {
			if (mostra.rtt === null && typeof informe.roundTripTime === 'number') {
				mostra.rtt = informe.roundTripTime * 1000;
			}
			if (mostra.jitter === null && typeof informe.jitter === 'number') {
				mostra.jitter = informe.jitter * 1000;
			}
			if (typeof informe.fractionLost === 'number') {
				const percentatgePerdua = informe.fractionLost * 100;
				if (mostra.perduaRemota === null || percentatgePerdua > mostra.perduaRemota) {
					mostra.perduaRemota = percentatgePerdua;
				}
			}
		}
	}
	return mostra;
}

// Bytes -> kbps entre dues mesures (0 si és la primera mesura)
function bytesAKbps(actual, anterior, segons) {
	if (anterior <= 0) {
		return 0;
	}
	return Math.round(Math.max(0, actual - anterior) * 8 / (segons * 1000));
}

// Paquets -> paquets per segon entre dues mesures (0 si és la primera mesura)
function paquetsPerSegon(actual, anterior, segons) {
	if (anterior <= 0) {
		return 0;
	}
	return Math.round(Math.max(0, actual - anterior) / segons);
}

function calculaTaxesParticipant(actual, anterior, segons) {
	return {
		kbpsVideo: bytesAKbps(actual.bytesVideo, anterior.bytesVideo, segons),
		kbpsAudio: bytesAKbps(actual.bytesAudio, anterior.bytesAudio, segons),
		paquetsAudioPerSegon: paquetsPerSegon(actual.paquetsAudio, anterior.paquetsAudio, segons)
	};
}

function calculaPerdua(mostra) {
	if (mostra.perduaRemota !== null) {
		return mostra.perduaRemota;
	}
	const nousPaquets = Math.max(0, mostra.paquetsTotals - mostraAnterior.paquetsTotals);
	const nousPerduts = Math.max(0, mostra.paquetsPerduts - mostraAnterior.paquetsPerduts);
	if (nousPaquets > 0) {
		return nousPerduts / nousPaquets * 100;
	}
	if (mostra.paquetsTotals > 0) {
		return mostra.paquetsPerduts / mostra.paquetsTotals * 100;
	}
	return 0;
}

// Actualitza les targetes de la interfície amb els valors calculats
function mostraDades(taxes, mostra, perdua) {
	taxaVideoMeva.textContent = `${taxes.enviat.kbpsVideo} kbps`;
	infoVideoMeu.textContent = mostra.enviat.detallsVideo || '--';
	taxaAudioMeva.textContent = `${taxes.enviat.kbpsAudio} kbps`;
	infoAudioMeu.textContent = [mostra.enviat.codecAudio, `${taxes.enviat.paquetsAudioPerSegon} paq/s`].filter(Boolean).join(' · ');
	taxaVideoAltre.textContent = `${taxes.rebut.kbpsVideo} kbps`;
	infoVideoAltre.textContent = mostra.rebut.detallsVideo || '--';
	taxaAudioAltre.textContent = `${taxes.rebut.kbpsAudio} kbps`;
	infoAudioAltre.textContent = [mostra.rebut.codecAudio, `${taxes.rebut.paquetsAudioPerSegon} paq/s`].filter(Boolean).join(' · ');
	textRtt.textContent = formataTemps(mostra.rtt);
	textJitter.textContent = formataTemps(mostra.jitter);
	textPerdua.textContent = `${perdua.toFixed(1)} %`;
	mostraQualitat(textRtt, mostra.rtt, 100, 250);
	mostraQualitat(textJitter, mostra.jitter, 30, 80);
	mostraQualitat(textPerdua, perdua, 2, 8);
}

// Guarda un punt a l'historial del gràfic en directe (màxim 30 punts)
function desaPunt(taxes) {
	puntsGrafic.push({
		hora: horaActual(),
		videoMeu: taxes.enviat.kbpsVideo,
		videoAltre: taxes.rebut.kbpsVideo,
		audioMeu: taxes.enviat.kbpsAudio,
		audioAltre: taxes.rebut.kbpsAudio
	});
	if (puntsGrafic.length > 30) {
		puntsGrafic.shift();
	}
}

// Actualitza la mitjana acumulada del perfil de xarxa actiu (per a la pestanya "Comparativa")
function desaDadesPerfil(taxes, mostra, perdua) {
	const dadesPerfil = dadesPerfils[perfilActiu];
	if (!dadesPerfil) {
		return;
	}

	// Mitjana incremental: nova_mitjana = mitjana + (valor - mitjana) / nombre_de_mostres
	const actualitzaMitjana = (actual, valor) => {
		return actual + (valor - actual) / dadesPerfil.nombreMostres;
	};
	dadesPerfil.nombreMostres += 1;
	dadesPerfil.videoMeu = actualitzaMitjana(dadesPerfil.videoMeu, taxes.enviat.kbpsVideo);
	dadesPerfil.videoAltre = actualitzaMitjana(dadesPerfil.videoAltre, taxes.rebut.kbpsVideo);
	dadesPerfil.audioMeu = actualitzaMitjana(dadesPerfil.audioMeu, taxes.enviat.kbpsAudio);
	dadesPerfil.audioAltre = actualitzaMitjana(dadesPerfil.audioAltre, taxes.rebut.kbpsAudio);
	if (mostra.rtt !== null) {
		dadesPerfil.rtt = actualitzaMitjana(dadesPerfil.rtt, mostra.rtt);
	}
	if (mostra.jitter !== null) {
		dadesPerfil.jitter = actualitzaMitjana(dadesPerfil.jitter, mostra.jitter);
	}
	dadesPerfil.perdua = actualitzaMitjana(dadesPerfil.perdua, perdua);
}

// Una mesura completa (s'executa cada segon)
async function actualitzaDades() {
	if (dadesEnPausa || !connexioEstablerta(connexioTrucada)) {
		return;
	}
	let estadistiques;
	try {
		estadistiques = await connexioTrucada.getStats();
	} catch (error) {
		return; // La connexió s'ha tancat mentre demanàvem les dades
	}

	const mostra = llegeixDades(estadistiques);
	const ara = performance.now();
	const segons = Math.max(0.2, (ara - instantMostraAnterior) / 1000);
	instantMostraAnterior = ara;
	const taxes = {
		enviat: calculaTaxesParticipant(mostra.enviat, mostraAnterior.enviat, segons),
		rebut: calculaTaxesParticipant(mostra.rebut, mostraAnterior.rebut, segons)
	};
	const perdua = calculaPerdua(mostra);
	mostraAnterior = mostra;

	mostraDades(taxes, mostra, perdua);
	desaPunt(taxes);
	desaDadesPerfil(taxes, mostra, perdua);
	redibuixaGrafics();
}

function iniciaDades() {
	aturaDades();
	posaDadesEnPausa(false);
	reiniciaComptadors();
	puntsGrafic = [];
	temporitzadorDades = setInterval(actualitzaDades, 1000);
}

function aturaDades() {
	if (temporitzadorDades) {
		clearInterval(temporitzadorDades);
		temporitzadorDades = null;
	}
}

// Cada perfil acumula la mitjana de les mostres preses mentre està seleccionat.
function creaDadesPerfils() {
	const dadesInicials = {};
	for (const [clau, perfil] of Object.entries(PERFILS_NETEM)) {
		dadesInicials[clau] = {
			nom: perfil.etiquetaCurta,
			nombreMostres: 0,
			videoMeu: 0,
			videoAltre: 0,
			audioMeu: 0,
			audioAltre: 0,
			rtt: 0,
			jitter: 0,
			perdua: 0
		};
	}
	return dadesInicials;
}

// Mostra la comanda del perfil escollit.
function triaPerfil(clau) {
	const perfil = PERFILS_NETEM[clau];
	if (!perfil) {
		return;
	}
	perfilActiu = clau;
	for (const boto of botonsPerfil) {
		boto.classList.toggle('actiu', boto.dataset.perfil === clau);
	}
	textOrdre.textContent = perfil.ordre;
	textPerfil.textContent = perfil.descripcio;
	mostraPerfil();
	dibuixaComparativa();
}
for (const boto of botonsPerfil) {
	boto.addEventListener('click', () => {
		triaPerfil(boto.dataset.perfil);
	});
}

botoCopiarOrdre.addEventListener('click', async () => {
	const ordre = textOrdre.textContent.trim();
	if (!ordre) {
		return;
	}
	await navigator.clipboard.writeText(ordre);
	botoCopiarOrdre.classList.add('copiat');
	botoCopiarOrdre.textContent = 'Copiat!';
	setTimeout(() => {
		botoCopiarOrdre.classList.remove('copiat');
		botoCopiarOrdre.textContent = 'Copiar';
	}, 1800);
});

// Configuració de les mètriques de la comparativa.
const INFO_MESURES = {
	videoMeu: {
		titol: 'Bitrate vídeo enviat (kbps)',
		unitat: 'kbps',
		escalaMinima: 500,
		decimals: 0
	},
	videoAltre: {
		titol: 'Bitrate vídeo rebut (kbps)',
		unitat: 'kbps',
		escalaMinima: 500,
		decimals: 0
	},
	audioMeu: {
		titol: 'Bitrate àudio enviat (kbps)',
		unitat: 'kbps',
		escalaMinima: 64,
		decimals: 0
	},
	audioAltre: {
		titol: 'Bitrate àudio rebut (kbps)',
		unitat: 'kbps',
		escalaMinima: 64,
		decimals: 0
	},
	rtt: {
		titol: 'RTT real mitjà (ms)',
		unitat: 'ms',
		escalaMinima: 50,
		decimals: 1
	},
	jitter: {
		titol: 'Jitter real mitjà (ms)',
		unitat: 'ms',
		escalaMinima: 10,
		decimals: 1
	},
	perdua: {
		titol: 'Pèrdua real de paquets (%)',
		unitat: '%',
		escalaMinima: 5,
		decimals: 1
	}
};
function colorMesura() {
	if (mesuraVisible === 'videoMeu' || mesuraVisible === 'audioMeu') {
		return colorMeu;
	}
	if (mesuraVisible === 'videoAltre' || mesuraVisible === 'audioAltre') {
		return nomAltre ? colorAltre : '#8ab4f8';
	}
	return '#8ab4f8';
}

// Dades de la comparativa, a punt per dibuixar.
function valorsComparativa() {
	const mesura = INFO_MESURES[mesuraVisible];
	const valors = [];
	for (const [clau, dades] of Object.entries(dadesPerfils)) {
		if (dades.nombreMostres > 0) {
			valors.push({
				clau,
				nom: dades.nom,
				mostres: dades.nombreMostres,
				valor: Number(dades[mesuraVisible].toFixed(mesura.decimals))
			});
		}
	}
	return valors;
}

pestanyesMesura.forEach(boto => {
	boto.addEventListener('click', () => {
		for (const pestanya of pestanyesMesura) {
			pestanya.classList.remove('actiu');
		}
		boto.classList.add('actiu');
		mesuraVisible = boto.dataset.mesura;
		ajudaResultat.textContent = '';
		dibuixaComparativa();
	});
});
botoReiniciarDades.addEventListener('click', () => {
	dadesPerfils = creaDadesPerfils();
	puntsGrafic = [];
	redibuixaGrafics();
});
window.addEventListener('resize', () => {
	if (!pantallaTrucada.hidden) {
		ajustaVideos();
		redibuixaGrafics();
	}
});
