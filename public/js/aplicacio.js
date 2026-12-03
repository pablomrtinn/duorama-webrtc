// Connexió Socket.IO i elements de la pàgina.
// Els scripts comparteixen estat i es carreguen en ordre.

const client = io();
const pantallaEntrada = document.getElementById('pantallaEntrada');
const pantallaTrucada = document.getElementById('pantallaTrucada');
const capcaleraTrucada = document.getElementById('capcaleraTrucada');
const peuTrucada = document.getElementById('peuTrucada');
const formulariSala = document.getElementById('formulariSala');
const campSala = document.getElementById('campSala');
const campNom = document.getElementById('campNom');
const selectorColor = document.getElementById('selectorColor');
const botoEntrar = document.getElementById('botoEntrar');
const textEstat = document.getElementById('textEstat');
const missatgeDispositius = document.getElementById('missatgeDispositius');
const targetaPrevia = document.getElementById('targetaPrevia');
const videoPrevi = document.getElementById('videoPrevi');
const avatarPrevi = document.getElementById('avatarPrevi');
const inicialPrevia = document.getElementById('inicialPrevia');
const nomPrevi = document.getElementById('nomPrevi');
const iconaSilenciPrevi = document.getElementById('iconaSilenciPrevi');
const botoMicroPrevi = document.getElementById('botoMicroPrevi');
const botoCameraPrevi = document.getElementById('botoCameraPrevi');
const botoGirarPrevi = document.getElementById('botoGirarPrevi');
const selectorMicro = document.getElementById('selectorMicro');
const selectorCamera = document.getElementById('selectorCamera');
const nomSalaTrucada = document.getElementById('nomSalaTrucada');
const botoCopiarSala = document.getElementById('botoCopiarSala');
const missatgeCopia = document.getElementById('missatgeCopia');
const textParticipants = document.getElementById('textParticipants');
const textTrucada = document.getElementById('textTrucada');
const videosTrucada = document.getElementById('videosTrucada');
const targetaMeva = document.getElementById('targetaMeva');
const videoMeu = document.getElementById('videoMeu');
const avatarMeu = document.getElementById('avatarMeu');
const inicialMeva = document.getElementById('inicialMeva');
const textNomMeu = document.getElementById('textNomMeu');
const iconaSilenciMeva = document.getElementById('iconaSilenciMeva');
const botoGirar = document.getElementById('botoGirar');
const targetaAltre = document.getElementById('targetaAltre');
const videoAltre = document.getElementById('videoAltre');
const avatarAltre = document.getElementById('avatarAltre');
const inicialAltre = document.getElementById('inicialAltre');
const textNomAltre = document.getElementById('textNomAltre');
const iconaSilenciAltre = document.getElementById('iconaSilenciAltre');
const botoMicro = document.getElementById('botoMicro');
const botoVideo = document.getElementById('botoVideo');
const botoDades = document.getElementById('botoDades');
const pestanyesMobil = document.querySelectorAll('[data-pestanya-mobil]');
const botoDispositius = document.getElementById('botoDispositius');
const menuDispositius = document.getElementById('menuDispositius');
const selectorMicroTrucada = document.getElementById('selectorMicroTrucada');
const selectorCameraTrucada = document.getElementById('selectorCameraTrucada');
const botoPenjar = document.getElementById('botoPenjar');

// Panell esquerre: Estadístiques en temps real
const panellDades = document.getElementById('panellDades');
const botoTancarDades = document.getElementById('botoTancarDades');
const botoPausa = document.getElementById('botoPausa');
const iconaPausa = document.getElementById('iconaPausa');
const iconaReprendre = document.getElementById('iconaReprendre');
const textPausa = document.getElementById('textPausa');
const avisPausa = document.getElementById('avisPausa');
const panellDirecte = document.getElementById('panellDirecte');
const textPerfilDirecte = document.getElementById('textPerfilDirecte');

// Panell dret: Perfils & Comparativa
const panellComparativa = document.getElementById('panellComparativa');
const botoTancarComparativa = document.getElementById('botoTancarComparativa');
const textPerfilProva = document.getElementById('textPerfilProva');
const panellProva = document.getElementById('panellProva');

// Targetes de participants i mètriques reals
const targetaDadesMeves = document.getElementById('targetaDadesMeves');
const puntDadesMeves = document.getElementById('puntDadesMeves');
const nomDadesMeves = document.getElementById('nomDadesMeves');
const taxaVideoMeva = document.getElementById('taxaVideoMeva');
const infoVideoMeu = document.getElementById('infoVideoMeu');
const taxaAudioMeva = document.getElementById('taxaAudioMeva');
const infoAudioMeu = document.getElementById('infoAudioMeu');
const targetaDadesAltre = document.getElementById('targetaDadesAltre');
const puntDadesAltre = document.getElementById('puntDadesAltre');
const nomDadesAltre = document.getElementById('nomDadesAltre');
const taxaVideoAltre = document.getElementById('taxaVideoAltre');
const infoVideoAltre = document.getElementById('infoVideoAltre');
const taxaAudioAltre = document.getElementById('taxaAudioAltre');
const infoAudioAltre = document.getElementById('infoAudioAltre');
const textRtt = document.getElementById('textRtt');
const textJitter = document.getElementById('textJitter');
const textPerdua = document.getElementById('textPerdua');

// Gràfics en temps real
const graficVideo = document.getElementById('graficVideo');
const ajudaVideo = document.getElementById('ajudaVideo');
const puntVideoMeu = document.getElementById('puntVideoMeu');
const textVideoMeu = document.getElementById('textVideoMeu');
const puntVideoAltre = document.getElementById('puntVideoAltre');
const textVideoAltre = document.getElementById('textVideoAltre');
const graficAudio = document.getElementById('graficAudio');
const ajudaAudio = document.getElementById('ajudaAudio');
const puntAudioMeu = document.getElementById('puntAudioMeu');
const textAudioMeu = document.getElementById('textAudioMeu');
const puntAudioAltre = document.getElementById('puntAudioAltre');
const textAudioAltre = document.getElementById('textAudioAltre');

// Selector de perfil netem.sh + Comparativa
const botonsPerfil = document.querySelectorAll('[data-perfil]');
const textOrdre = document.getElementById('textOrdre');
const textPerfil = document.getElementById('textPerfil');
const botoCopiarOrdre = document.getElementById('botoCopiarOrdre');
const botoReiniciarDades = document.getElementById('botoReiniciarDades');
const pestanyesMesura = document.querySelectorAll('[data-mesura]');
const titolMesura = document.getElementById('titolMesura');
const ajudaResultat = document.getElementById('ajudaResultat');
const graficProva = document.getElementById('graficProva');

// STUN ajuda a descobrir l'adreça pública per establir connexions P2P.
const SERVIDORS_STUN = [
	{ urls: 'stun:stun.l.google.com:19302' },
	{ urls: 'stun:stun1.l.google.com:19302' }
];

// ---------- Colors dels perfils ----------
const COLORS_PERFIL = ['#4285f4', '#ea4335', '#34a853', '#fbbc04', '#a142f4', '#24c1e0', '#fa7b17', '#f538a0', '#7f868d'];

// ---------- Perfils de xarxa (netem.sh) ----------
const PERFILS_NETEM = {
	off: {
		nom: 'Fibra',
		etiquetaCurta: 'Fibra',
		ordre: 'sudo ./netem.sh off',
		descripcio: 'Sense restriccions (xarxa normal). Afegeix "lo" al final si proves en localhost.'
	},
	wifi: {
		nom: 'Wi-Fi',
		etiquetaCurta: 'Wi-Fi',
		ordre: 'sudo ./netem.sh wifi',
		descripcio: '15ms de retard, 0.2% de pèrdua.'
	},
	'4g': {
		nom: '4G',
		etiquetaCurta: '4G',
		ordre: 'sudo ./netem.sh 4g',
		descripcio: '45ms de retard, 1% de pèrdua, límit 2 Mbps.'
	},
	'3g': {
		nom: '3G',
		etiquetaCurta: '3G',
		ordre: 'sudo ./netem.sh 3g',
		descripcio: '120ms de retard, 3% de pèrdua, límit 500 kbps.'
	},
	congested: {
		nom: 'Congestió',
		etiquetaCurta: 'Cong.',
		ordre: 'sudo ./netem.sh congested',
		descripcio: '220ms de retard, 8% de pèrdua, límit 250 kbps.'
	},
	'low-fps': {
		nom: 'Pocs FPS',
		etiquetaCurta: 'LowFPS',
		ordre: 'sudo ./netem.sh low-fps',
		descripcio: '180ms de retard, 10% de pèrdua, límit 45 kbps (força caiguda dràstica de FPS).'
	},
	'super-congested': {
		nom: 'Super Cong.',
		etiquetaCurta: 'Super',
		ordre: 'sudo ./netem.sh super-congested',
		descripcio: '450ms de retard, 22% de pèrdua, límit 90 kbps.'
	},
	satellite: {
		nom: 'Satèl·lit',
		etiquetaCurta: 'Sat.',
		ordre: 'sudo ./netem.sh satellite',
		descripcio: '600ms de retard, 2% de pèrdua, límit 1 Mbps (molta latència però ample de banda decent).'
	}
};

//  Estat global de l'aplicació (variables compartides)

let fluxMeu = new MediaStream();
let fluxAltre = new MediaStream();
let connexioTrucada = null;
// Cada canal té un emissor i un receptor (transceiver).
let canalAudio = null;
let canalVideo = null;
let heIniciatTrucada = false; // true si nosaltres hem creat l'oferta
let temporitzadorReintentIce = null; // temporitzador per reiniciar ICE si es talla

let salaMeva = null;
let nomMeu = null;
let colorMeu = COLORS_PERFIL[Math.floor(Math.random() * COLORS_PERFIL.length)];
let colorsUsats = [];
let temporitzadorColorsSala = null;
let microfonsDisponibles = [];
let cameresDisponibles = [];
let idMicroTriat = '';
let idCameraTriada = '';
let costatCamera = 'user';
let idParticipantRemot = null;
let nomAltre = null;
let colorAltre = '#5f6368';
let altreSilenciat = true;
let candidatsIcePendents = [];
let contextAudio = null;
let temporitzadorAmagaParticipant = null;
