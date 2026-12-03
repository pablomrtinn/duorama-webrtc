//  Detecció de veu (il·lumina la targeta de qui parla)

// Un únic monitor de veu per cada flux.
const monitorsVeu = new WeakMap();
function detectaVeu(flux, targetes, comprovaSilenci) {
	if (flux.getAudioTracks().length === 0) {
		return;
	}
	const monitorAnterior = monitorsVeu.get(flux);
	if (monitorAnterior) {
		monitorAnterior.atura();
	}
	try {
		if (!contextAudio) {
			const MotorAudio = window.AudioContext || window.webkitAudioContext;
			contextAudio = new MotorAudio();
		}
		if (contextAudio.state === 'suspended') {
			contextAudio.resume();
		}
		const fontAudio = contextAudio.createMediaStreamSource(flux);
		const analitzador = contextAudio.createAnalyser();
		analitzador.fftSize = 256;
		fontAudio.connect(analitzador);
		const nivellsSo = new Uint8Array(analitzador.frequencyBinCount);
		let enMarxa = true;
		monitorsVeu.set(flux, {
			atura() {
				enMarxa = false;
				try {
					fontAudio.disconnect();
				} catch (error) {}
			}
		});
		function comprovaVolum() {
			if (!enMarxa || !flux.active) {
				return;
			}
			const teAudioActiu = flux.getAudioTracks().some(pista => pista.enabled);
			const silenciat = comprovaSilenci?.() || false;
			let estaParlant = false;
			if (teAudioActiu && !silenciat) {
				analitzador.getByteFrequencyData(nivellsSo);
				let sumaNivells = 0;
				for (const nivell of nivellsSo) {
					sumaNivells += nivell;
				}
				estaParlant = sumaNivells / nivellsSo.length > 18;
			}
			for (const targeta of targetes) {
				targeta.classList.toggle('parlant', estaParlant);
			}
			requestAnimationFrame(comprovaVolum);
		}
		comprovaVolum();
	} catch (error) {
		// Ignorar si Web Audio API no està disponible
	}
}

//  Llista de dispositius, icones de silenci i mirall de càmera

// Comprova si la càmera i el micròfon estan actius.
function estatDispositius() {
	const pistaEncesa = pista => pista.enabled && pista.readyState === 'live';
	return {
		micEnabled: fluxMeu.getAudioTracks().some(pistaEncesa),
		cameraEnabled: fluxMeu.getVideoTracks().some(pistaEncesa)
	};
}

function mostraIconaSilenci(icona, esSilenciat) {
	if (esSilenciat) {
		icona.removeAttribute('hidden');
		icona.style.display = 'inline-block';
	} else {
		icona.setAttribute('hidden', '');
		icona.style.display = 'none';
	}
}
mostraIconaSilenci(iconaSilenciAltre, false);
function esCameraPosterior(etiqueta) {
	return /back|rear|environment|traser|darrer|posterior/.test((etiqueta || '').toLowerCase());
}

function ajustaMirall(pistaVideo, costatPerDefecte = null) {
	const orientacio = pistaVideo?.getSettings?.().facingMode;
	if (orientacio === 'environment' || orientacio === 'user') {
		costatCamera = orientacio;
	} else if (esCameraPosterior(pistaVideo?.label) || costatPerDefecte === 'environment') {
		costatCamera = 'environment';
	} else {
		costatCamera = 'user';
	}
	const esPosterior = costatCamera === 'environment';
	videoPrevi.classList.toggle('sense-mirall', esPosterior);
	videoMeu.classList.toggle('sense-mirall', esPosterior);
}

// Omple el selector amb els dispositius disponibles.
function ompleSelector(selector, dispositius, prefixPerDefecte, idTriat, textBuit) {
	selector.innerHTML = '';
	if (dispositius.length === 0) {
		const opcio = document.createElement('option');
		opcio.value = '';
		opcio.textContent = textBuit;
		selector.appendChild(opcio);
		selector.disabled = true;
		return;
	}
	selector.disabled = false;
	dispositius.forEach((dispositiu, index) => {
		const opcio = document.createElement('option');
		opcio.value = dispositiu.deviceId;
		opcio.textContent = dispositiu.label || `${prefixPerDefecte} ${index + 1}`;
		selector.appendChild(opcio);
	});
	const seleccioDisponible = dispositius.some(dispositiu => dispositiu.deviceId === idTriat);
	if (idTriat && seleccioDisponible) {
		selector.value = idTriat;
	} else {
		selector.value = dispositius[0].deviceId;
	}
}

function mostraBotonsGirar() {
	const potGirar = estatDispositius().cameraEnabled && cameresDisponibles.length > 1;
	botoGirarPrevi.hidden = !potGirar;
	botoGirar.hidden = !potGirar;
}

// Actualitza la llista de càmeres i micròfons.
async function carregaDispositius() {
	if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
		return;
	}
	const dispositius = await navigator.mediaDevices.enumerateDevices();
	microfonsDisponibles = dispositius.filter(dispositiu => dispositiu.kind === 'audioinput');
	cameresDisponibles = dispositius.filter(dispositiu => dispositiu.kind === 'videoinput');

	const pistaMicro = pistesActives('audio')[0];
	const pistaCamera = pistesActives('video')[0];
	idMicroTriat = pistaMicro?.getSettings?.().deviceId || idMicroTriat;
	idCameraTriada = pistaCamera?.getSettings?.().deviceId || idCameraTriada;
	const teMicro = microfonsDisponibles.length > 0;
	const teCamera = cameresDisponibles.length > 0;
	botoMicroPrevi.disabled = !teMicro;
	botoMicro.disabled = !teMicro;
	botoCameraPrevi.disabled = !teCamera;
	botoVideo.disabled = !teCamera;
	ompleSelector(selectorMicro, microfonsDisponibles, 'Micròfon', idMicroTriat, 'Cap micròfon');
	ompleSelector(selectorMicroTrucada, microfonsDisponibles, 'Micròfon', idMicroTriat, 'Cap micròfon');
	ompleSelector(selectorCamera, cameresDisponibles, 'Càmera', idCameraTriada, 'Cap càmera');
	ompleSelector(selectorCameraTrucada, cameresDisponibles, 'Càmera', idCameraTriada, 'Cap càmera');
	mostraBotonsGirar();
	if (teMicro && teCamera) {
		missatgeDispositius.textContent = 'Càmera i micròfon detectats.';
	} else if (teMicro) {
		missatgeDispositius.textContent = 'Només s’ha detectat micròfon.';
	} else if (teCamera) {
		missatgeDispositius.textContent = 'Només s’ha detectat càmera.';
	} else {
		missatgeDispositius.textContent = 'No s’ha detectat cap càmera ni micròfon.';
	}
}
carregaDispositius();
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
	navigator.mediaDevices.addEventListener('devicechange', carregaDispositius);
}

//  Pistes locals: canvi de dispositiu, girar càmera, activar/desactivar micròfon i càmera

// ---------- Funcions auxiliars per a les pistes locals ----------
// "kind" és sempre 'audio' o 'video'.

const MISSATGES_PISTA = {
	audio: {
		errorCanvi: 'No s’ha pogut canviar el micròfon.',
		errorPermis: 'Permís denegat amb el micròfon.'
	},
	video: {
		errorCanvi: 'No s’ha pogut canviar la càmera.',
		errorPermis: 'Permís denegat amb la càmera.'
	}
};

// Pistes locals d'un tipus que encara estan vives
function pistesActives(tipus) {
	return fluxMeu.getTracks().filter(pista => pista.kind === tipus && pista.readyState === 'live');
}

// Transceiver de WebRTC associat a cada tipus (null si encara no hi ha connexió)
function buscaCanal(tipus) {
	return tipus === 'audio' ? canalAudio : canalVideo;
}

// El navegador prefereix la càmera frontal si encara no se n’ha triat cap.
function opcionsDispositiu(tipus, idDispositiu) {
	if (idDispositiu) {
		return { deviceId: { exact: idDispositiu } };
	}
	if (tipus === 'video') {
		return { facingMode: { ideal: 'user' } };
	}
	return true;
}

// Demana permís i obre una pista nova del tipus indicat
async function obrePista(tipus, requisits) {
	const flux = await navigator.mediaDevices.getUserMedia({
		[tipus]: requisits
	});
	return flux.getTracks()[0];
}

// Mostra el stream local a la previsualització i (si som dins la trucada) a la targeta pròpia
function mostraVideoMeu() {
	videoPrevi.srcObject = fluxMeu;
	videoPrevi.play().catch(() => {});
	if (salaMeva) {
		videoMeu.srcObject = fluxMeu;
		videoMeu.play().catch(() => {});
	}
}

// Afegeix una pista nova al stream local i, si hi ha trucada, l'envia a l'altre participant
async function afegeixPistaMeva(tipus, pistaNova, costatPerDefecte = null) {
	fluxMeu.addTrack(pistaNova);
	if (tipus === 'video') {
		ajustaMirall(pistaNova, costatPerDefecte);
		mostraVideoMeu();
	} else {
		detectaVeu(fluxMeu, [targetaPrevia, targetaMeva]);
	}
	const transceptor = buscaCanal(tipus);
	if (transceptor && transceptor.sender) {
		transceptor.direction = 'sendrecv';
		await transceptor.sender.replaceTrack(pistaNova);
	}
}

// Substitueix les pistes velles per una de nova, mantenint l'estat (activada/silenciada)
async function substitueixPista(tipus, pistaNova, pistesAnteriors, costatPerDefecte = null) {
	pistaNova.enabled = pistesAnteriors.some(pista => pista.enabled);
	for (const pista of pistesAnteriors) {
		pista.stop();
		fluxMeu.removeTrack(pista);
	}
	await afegeixPistaMeva(tipus, pistaNova, costatPerDefecte);
}

// ---------- Canviar de dispositiu ----------

async function canviaDispositiu(tipus, idDispositiu, costatPerDefecte = null) {
	if (tipus === 'audio') {
		idMicroTriat = idDispositiu;
		selectorMicro.value = idDispositiu;
		selectorMicroTrucada.value = idDispositiu;
	} else {
		idCameraTriada = idDispositiu;
		selectorCamera.value = idDispositiu;
		selectorCameraTrucada.value = idDispositiu;
	}
	const pistesAnteriors = pistesActives(tipus);
	if (pistesAnteriors.length === 0) {
		return;
	} // Encara no hi ha pista: n'hi ha prou amb recordar la selecció

	try {
		const pistaNova = await obrePista(tipus, opcionsDispositiu(tipus, idDispositiu));
		await substitueixPista(tipus, pistaNova, pistesAnteriors, costatPerDefecte);
		await carregaDispositius();
		actualitzaEstatDispositius();
	} catch (error) {
		textEstat.textContent = MISSATGES_PISTA[tipus].errorCanvi;
	}
}

// Girar la càmera: salta directament entre frontal i posterior al mòbil;
// si no es distingeixen per nom, va rotant entre els dispositius disponibles.
async function giraCamera() {
	const pistesAnteriors = pistesActives('video');
	if (pistesAnteriors.length === 0) {
		return;
	}
	const costatSeguent = costatCamera === 'user' ? 'environment' : 'user';
	const volPosterior = costatSeguent === 'environment';
	const cameraSeguent = cameresDisponibles.find(dispositiu =>
		dispositiu.deviceId !== idCameraTriada && esCameraPosterior(dispositiu.label) === volPosterior
	);
	if (cameraSeguent) {
		await canviaDispositiu('video', cameraSeguent.deviceId, costatSeguent);
		return;
	}
	if (cameresDisponibles.length >= 2) {
		const indexActual = cameresDisponibles.findIndex(camera => camera.deviceId === idCameraTriada);
		// Si no trobem l’actual, findIndex retorna -1 i comencem per la primera.
		const indexSeguent = (indexActual + 1) % cameresDisponibles.length;
		await canviaDispositiu('video', cameresDisponibles[indexSeguent].deviceId, costatSeguent);
		return;
	}
	try {
		const pistaNova = await obrePista('video', {
			facingMode: {
				ideal: costatSeguent
			}
		});
		await substitueixPista('video', pistaNova, pistesAnteriors, costatSeguent);
		await carregaDispositius();
		actualitzaEstatDispositius();
	} catch (error) {
		// Ignorar si el dispositiu no suporta el canvi
	}
}

for (const selector of [selectorMicro, selectorMicroTrucada]) {
	selector.addEventListener('change', () => canviaDispositiu('audio', selector.value));
}
for (const selector of [selectorCamera, selectorCameraTrucada]) {
	selector.addEventListener('change', () => canviaDispositiu('video', selector.value));
}
botoGirarPrevi.addEventListener('click', giraCamera);
botoGirar.addEventListener('click', giraCamera);

// ---------- Activar / desactivar micròfon i càmera ----------

// Si encara no hi ha pista, la demana (primer cop). Si ja n'hi ha, només l'activa/desactiva.
async function commutaDispositiu(tipus) {
	const pistes = pistesActives(tipus);
	if (pistes.length === 0) {
		try {
			const idPreferit = tipus === 'audio' ? idMicroTriat : idCameraTriada;
			const pistaNova = await obrePista(tipus, opcionsDispositiu(tipus, idPreferit));
			await afegeixPistaMeva(tipus, pistaNova);
			await carregaDispositius();
		} catch (error) {
			textEstat.textContent = MISSATGES_PISTA[tipus].errorPermis;
			return;
		}
	} else {
		for (const pista of pistes) {
			pista.enabled = !pista.enabled;
		}
	}
	actualitzaEstatDispositius();
}

function actualitzaEstatDispositius() {
	const {
		micEnabled: microActiu,
		cameraEnabled: cameraActiva
	} = estatDispositius();
	for (const boto of [botoMicro, botoMicroPrevi]) {
		boto.classList.toggle('inactiu', !microActiu);
	}
	for (const boto of [botoVideo, botoCameraPrevi]) {
		boto.classList.toggle('inactiu', !cameraActiva);
	}
	mostraIconaSilenci(iconaSilenciPrevi, !microActiu);
	mostraIconaSilenci(iconaSilenciMeva, !microActiu);
	avatarPrevi.classList.toggle('amagat', cameraActiva);
	avatarMeu.classList.toggle('amagat', cameraActiva);
	mostraBotonsGirar();
	if (salaMeva || idParticipantRemot) {
		client.emit('media-state', {
			roomId: salaMeva,
			to: idParticipantRemot,
			cameraEnabled: cameraActiva,
			micEnabled: microActiu
		});
	}
}

for (const boto of [botoMicroPrevi, botoMicro]) {
	boto.addEventListener('click', () => commutaDispositiu('audio'));
}
for (const boto of [botoCameraPrevi, botoVideo]) {
	boto.addEventListener('click', () => commutaDispositiu('video'));
}
