//  Connexió WebRTC entre els dos participants (PeerConnection, ICE, oferta/resposta)

// El primer participant envia l’oferta i el segon la respon.
// Després intercanvien candidats ICE per trobar un camí.
// Si falla la connexió, l’iniciador torna a negociar ICE.

// ICE utilitza els servidors STUN definits a aplicacio.js.
const configuracioWebRTC = {
	iceServers: SERVIDORS_STUN
};

// Temps d'espera abans de reiniciar ICE quan l'estat és "disconnected" (pot recuperar-se sol)
const RETARD_REINTENT_ICE_MS = 4000;

// Evita processar candidats mentre s'està actualitzant la descripció remota.
let aplicantDescripcioRemota = false;

// Els missatges de senyalització només ens interessen si venen de l'altre participant actual
function esAltreUsuari(idClient) {
	return !idParticipantRemot || !idClient || idClient === idParticipantRemot;
}

function mostraConnexio() {
	textTrucada.textContent = 'Connexió establerta.';
	actualitzaEstatDispositius();
	mostraCamiIce(connexioTrucada);
}

function buscaParellaIce(estadistiques) {
	let parella = null;
	for (const informe of estadistiques.values()) {
		if (informe.type === 'transport' && informe.selectedCandidatePairId) {
			parella = estadistiques.get(informe.selectedCandidatePairId);
		}
	}
	if (!parella) {
		// Firefox antic: no hi ha transport.selectedCandidatePairId
		for (const informe of estadistiques.values()) {
			if (informe.type === 'candidate-pair' && informe.state === 'succeeded' && (informe.selected || informe.nominated)) {
				parella = informe;
			}
		}
	}
	return parella;
}

// Indica per quin camí va la connexió: host (xarxa local), srflx (directa via STUN) o relay (via TURN)
async function mostraCamiIce(connexio) {
	if (!connexio || connexio.camiIceMostrat) {
		return;
	}
	try {
		const estadistiques = await connexio.getStats();
		const parella = buscaParellaIce(estadistiques);
		if (!parella || connexio !== connexioTrucada) {
			return;
		}
		const candidatLocal = estadistiques.get(parella.localCandidateId) || {};
		const candidatRemot = estadistiques.get(parella.remoteCandidateId) || {};
		connexio.camiIceMostrat = true;
		const tipusConnexio = {
			host: 'directa (xarxa local)',
			srflx: 'directa (STUN)',
			prflx: 'directa (STUN)',
			relay: 'via TURN'
		};
		let etiqueta;
		if (candidatLocal.candidateType === 'relay' || candidatRemot.candidateType === 'relay') {
			etiqueta = tipusConnexio.relay;
		} else {
			etiqueta = tipusConnexio[candidatLocal.candidateType] || candidatLocal.candidateType || '?';
		}
		console.info(`[ICE] Camí seleccionat: local=${candidatLocal.candidateType}/${candidatLocal.protocol} remot=${candidatRemot.candidateType}/${candidatRemot.protocol} -> ${etiqueta}`);
		textTrucada.textContent = `Connexió establerta (${etiqueta}).`;
	} catch (error) {
		console.warn('[ICE] No s\'ha pogut llegir el camí seleccionat:', error);
	}
}

// Tanca la connexió actual i neteja tot el que hi estava lligat
function tancaConnexio() {
	clearTimeout(temporitzadorReintentIce);
	temporitzadorReintentIce = null;
	try {
		connexioTrucada?.close();
	} catch (error) {}
	connexioTrucada = null;
	canalAudio = null;
	canalVideo = null;
	candidatsIcePendents = [];
	aplicantDescripcioRemota = false;
}

// ---------- Crear la connexió ----------

// Prepara tota la connexió abans de processar missatges.
function creaConnexio(usuariRemot, esIniciador) {
	tancaConnexio(); // Per si quedava una connexió anterior

	mostraVistaIndividual(false);
	mostraAltreUsuari(usuariRemot);
	fluxAltre = new MediaStream();
	videoAltre.srcObject = fluxAltre;
	const connexio = new RTCPeerConnection(configuracioWebRTC);
	const idRemot = usuariRemot.id;
	connexioTrucada = connexio;
	heIniciatTrucada = esIniciador;

	escoltaConnexio(connexio, idRemot);
	return connexio;
}

// Els esdeveniments poden arribar quan ja hem començat una altra trucada.
function escoltaConnexio(connexio, idRemot) {
	connexio.onicecandidate = esdeveniment => {
		if (connexio !== connexioTrucada) {
			return;
		}
		if (!esdeveniment.candidate) {
			console.info('[ICE] Recollida de candidats local acabada.');
			return;
		}
		console.info(`[ICE] Candidat local: ${esdeveniment.candidate.type || '?'} ${esdeveniment.candidate.protocol || ''}`);
		client.emit('ice-candidate', {
			to: idRemot || idParticipantRemot,
			candidate: esdeveniment.candidate.toJSON()
		});
	};
	connexio.ontrack = esdeveniment => {
		if (connexio !== connexioTrucada) {
			return;
		}
		const tePista = fluxAltre.getTracks().some(pista => pista.id === esdeveniment.track.id);
		if (!tePista) {
			fluxAltre.addTrack(esdeveniment.track);
		}
		videoAltre.srcObject = fluxAltre;
		videoAltre.play().catch(() => {});
		if (esdeveniment.track.kind === 'audio') {
			detectaVeu(fluxAltre, [targetaAltre], () => altreSilenciat);
		}
	};

	// Error 701 = no s'ha pogut contactar amb un STUN/TURN (adreça bloquejada, credencials, port...)
	connexio.onicecandidateerror = esdeveniment => {
		if (connexio !== connexioTrucada) {
			return;
		}
		console.warn(`[ICE] Error de servidor ICE ${esdeveniment.url || ''}: ${esdeveniment.errorCode} ${esdeveniment.errorText || ''}`);
	};
	const comprovaEstat = () => comprovaConnexio(connexio);
	connexio.onconnectionstatechange = comprovaEstat;
	connexio.oniceconnectionstatechange = comprovaEstat;
}

// Connecta les nostres pistes (càmera/micròfon) als "transceivers" de la connexió.
// Un transceiver és el parell emissor+receptor d'un tipus de mitjà (àudio o vídeo).
async function connectaPistesMeves(connexio) {
	for (const transceptor of connexio.getTransceivers()) {
		const tipus = transceptor.receiver.track.kind;
		transceptor.direction = 'sendrecv';
		if (tipus === 'audio') {
			canalAudio = transceptor;
		}
		if (tipus === 'video') {
			canalVideo = transceptor;
		}
		const pistaLocal = pistesActives(tipus)[0];
		if (pistaLocal) {
			await transceptor.sender.replaceTrack(pistaLocal);
		}
	}
}

// ---------- Estat de la connexió i reconnexió ----------

function connexioEstablerta(connexio) {
	if (!connexio) {
		return false;
	}
	return connexio.connectionState === 'connected'
		|| connexio.iceConnectionState === 'connected'
		|| connexio.iceConnectionState === 'completed';
}

function comprovaConnexio(connexio) {
	if (connexio !== connexioTrucada) {
		return;
	}
	const estatTrucada = connexio.connectionState;
	const estatIce = connexio.iceConnectionState;
	console.info(`[ICE] connectionState=${estatTrucada} iceConnectionState=${estatIce}`);
	if (connexioEstablerta(connexio)) {
		clearTimeout(temporitzadorReintentIce);
		temporitzadorReintentIce = null;
		mostraConnexio();
		return;
	}
	if (estatIce === 'failed' || estatTrucada === 'failed') {
		textTrucada.textContent = 'Error de connexió ICE (comprova tallafocs, aïllament de clients de la xarxa o netem). Reintentant...';
		programaReintent(connexio, 0);
	} else if (estatIce === 'disconnected' || estatTrucada === 'disconnected') {
		textTrucada.textContent = 'Connexió interrompuda.';
		programaReintent(connexio, RETARD_REINTENT_ICE_MS);
	}
}

// Només qui ha iniciat la trucada reinicia ICE per evitar ofertes simultànies.
function programaReintent(connexio, retardMs) {
	if (!heIniciatTrucada) {
		return;
	}
	clearTimeout(temporitzadorReintentIce);
	temporitzadorReintentIce = setTimeout(() => reiniciaIce(connexio), retardMs);
}

async function reiniciaIce(connexio) {
	if (connexio !== connexioTrucada || connexio.signalingState !== 'stable') {
		return;
	}
	const estatIce = connexio.iceConnectionState;
	if (estatIce === 'connected' || estatIce === 'completed') {
		return;
	} // S'ha recuperat sola

	try {
		await enviaOferta(connexio, idParticipantRemot, {
			iceRestart: true
		});
	} catch (error) {
		console.error('Error reiniciant ICE:', error);
	}
}

// ---------- Intercanvi d'oferta / resposta ----------

async function enviaOferta(connexio, desti, opcionsOferta = {}) {
	const oferta = await connexio.createOffer(opcionsOferta);
	await connexio.setLocalDescription(oferta);
	if (connexio !== connexioTrucada) {
		return;
	} // S'ha tancat mentrestant

	client.emit('offer', {
		to: desti,
		offer: connexio.localDescription
	});
}

// Comprova que el candidat pertanyi a la negociació ICE de la descripció remota actual.
function esCandidatActual(candidat, descripcio) {
	if (!candidat || !descripcio || !descripcio.sdp) {
		return false;
	}

	// L'ufrag identifica la negociació ICE.
	let ufragCandidat = candidat.usernameFragment;
	if (!ufragCandidat && typeof candidat.candidate === 'string') {
		const coincidencia = candidat.candidate.match(/\bufrag\s+(\S+)/);
		if (coincidencia) {
			ufragCandidat = coincidencia[1];
		}
	}

	// Si el navegador no proporciona l'ufrag, no podem distingir generacions.
	if (!ufragCandidat) {
		return true;
	}
	for (const coincidencia of descripcio.sdp.matchAll(/^a=ice-ufrag:(.+)$/gm)) {
		if (coincidencia[1].trim() === ufragCandidat) {
			return true;
		}
	}
	return false;
}

// Candidats que han arribat abans que la descripció remota estigués preparada.
async function afegeixCandidatsPendents(connexio = connexioTrucada) {
	if (!connexio || connexio !== connexioTrucada || !connexio.remoteDescription) {
		return;
	}
	const cua = candidatsIcePendents;
	candidatsIcePendents = [];
	for (const candidat of cua) {
		if (connexio !== connexioTrucada) {
			return;
		}
		if (!esCandidatActual(candidat, connexio.remoteDescription)) {
			console.warn('Candidat ICE antic ignorat (ufrag diferent).');
			continue;
		}
		try {
			await connexio.addIceCandidate(candidat);
		} catch (error) {
			console.warn('Candidat ICE ignorat:', error);
		}
	}
}

// Qui ja era a la sala prepara els dos canals i envia l’oferta.
async function iniciaTrucada(usuariNou) {
	const connexio = creaConnexio(usuariNou, true);
	const opcionsCanal = { direction: 'sendrecv', streams: [fluxMeu] };
	canalAudio = connexio.addTransceiver('audio', opcionsCanal);
	canalVideo = connexio.addTransceiver('video', opcionsCanal);
	await connectaPistesMeves(connexio);
	if (connexio !== connexioTrucada) {
		return;
	}
	await enviaOferta(connexio, usuariNou.id);
	actualitzaEstatDispositius();
}

async function aplicaDescripcioRemota(connexio, descripcio) {
	aplicantDescripcioRemota = true;
	try {
		await connexio.setRemoteDescription(descripcio);
	} finally {
		aplicantDescripcioRemota = false;
	}
}

// Qui rep l’oferta hi afegeix les seves pistes i envia la resposta.
// Si ja hi ha connexió amb aquest mateix participant, és un ICE restart: reutilitzem la connexió.
async function responOferta({
	from: origen,
	name: nom,
	color,
	cameraEnabled: cameraActiva,
	micEnabled: microActiu,
	offer: oferta
}) {
	const mateixaTrucada = Boolean(connexioTrucada) && origen === idParticipantRemot;
	if (!mateixaTrucada) {
		creaConnexio({
			id: origen,
			name: nom,
			color,
			cameraEnabled: cameraActiva,
			micEnabled: microActiu
		}, false);
	}
	const connexio = connexioTrucada;
	await aplicaDescripcioRemota(connexio, oferta);
	await connectaPistesMeves(connexio);
	await afegeixCandidatsPendents(connexio);
	const resposta = await connexio.createAnswer();
	await connexio.setLocalDescription(resposta);
	if (connexio !== connexioTrucada) {
		return;
	}
	client.emit('answer', {
		to: origen,
		answer: connexio.localDescription
	});
	actualitzaEstatDispositius();
}

// ---------- Missatges que arriben del servidor ----------

client.on('user-joined', async usuariNou => {
	try {
		textTrucada.textContent = `${usuariNou.name} s'ha unit. Connectant...`;
		await iniciaTrucada(usuariNou);
	} catch (error) {
		console.error('Error creant offer WebRTC:', error);
		textTrucada.textContent = 'Error iniciant la trucada WebRTC.';
	}
});
client.on('offer', async dades => {
	try {
		await responOferta(dades);
	} catch (error) {
		console.error('Error processant offer WebRTC:', error);
		textTrucada.textContent = 'Error responent a la trucada WebRTC.';
	}
});
client.on('answer', async ({
	from: origen,
	answer: resposta
}) => {
	const connexio = connexioTrucada;
	if (!connexio || !esAltreUsuari(origen)) {
		return;
	}
	if (connexio.signalingState !== 'have-local-offer') {
		return;
	} // Resposta duplicada o fora de lloc

	try {
		await aplicaDescripcioRemota(connexio, resposta);
		await afegeixCandidatsPendents(connexio);
		actualitzaEstatDispositius();
	} catch (error) {
		console.error('Error processant answer WebRTC:', error);
	}
});
client.on('ice-candidate', async ({
	from: origen,
	candidate: candidat
}) => {
	if (!candidat || !esAltreUsuari(origen)) {
		return;
	}
	const connexio = connexioTrucada;

	// Durant una negociació nova, la descripció anterior encara pot estar activa.
	// Guardem els candidats fins que la nova descripció remota estigui preparada.
	if (!connexio || !connexio.remoteDescription || aplicantDescripcioRemota) {
		candidatsIcePendents.push(candidat);
		return;
	}

	// Ignorem candidats tardans d'un ICE restart anterior.
	if (!esCandidatActual(candidat, connexio.remoteDescription)) {
		console.warn('Candidat ICE antic ignorat (ufrag diferent).');
		return;
	}
	try {
		await connexio.addIceCandidate(candidat);
	} catch (error) {
		console.warn('Error afegint candidat ICE:', error);
	}
});
client.on('media-state', ({
	from: origen,
	cameraEnabled: cameraActiva,
	micEnabled: microActiu
}) => {
	if (!esAltreUsuari(origen)) {
		return;
	}
	mostraEstatAltre({
		cameraEnabled: cameraActiva,
		micEnabled: microActiu
	});
});
