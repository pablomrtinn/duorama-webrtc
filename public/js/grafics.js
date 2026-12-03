// Prepara el llenç amb la resolució de la pantalla.
function preparaLlenç(llenç, alcadaPerDefecte) {
	const ample = llenç.clientWidth;
	if (ample === 0) {
		return null;
	}
	const alcada = llenç.clientHeight || alcadaPerDefecte;
	const escala = window.devicePixelRatio || 1;
	llenç.width = ample * escala;
	llenç.height = alcada * escala;
	const context = llenç.getContext('2d');
	context.scale(escala, escala);
	return { context, ample, alcada };
}

// Ratolí i tacte comparteixen la mateixa lectura del punter.
function controlaPunter(llenç, mostraPunt, amagaPunt) {
	function mostraTacte(esdeveniment) {
		if (esdeveniment.touches.length > 0) {
			mostraPunt(esdeveniment.touches[0].clientX);
		}
	}
	llenç.addEventListener('mousemove', esdeveniment => mostraPunt(esdeveniment.clientX));
	llenç.addEventListener('mouseleave', () => amagaPunt('Passa el ratolí'));
	llenç.addEventListener('touchstart', mostraTacte, { passive: true });
	llenç.addEventListener('touchmove', mostraTacte, { passive: true });
	llenç.addEventListener('touchend', () => amagaPunt('Toca el gràfic'));
}

function colorsGrafic() {
	const estils = getComputedStyle(document.documentElement);
	return {
		graella: estils.getPropertyValue('--grafic-graella').trim(),
		eixos: estils.getPropertyValue('--grafic-eixos').trim(),
		secundari: estils.getPropertyValue('--grafic-secundari').trim(),
		neutre: estils.getPropertyValue('--grafic-neutre').trim(),
		text: estils.getPropertyValue('--grafic-text').trim()
	};
}

// Deixa espai per als números i les etiquetes dels eixos.
const MARGE_ESQUERRE_GRAFIC = 46;
const MARGE_DRET_GRAFIC = 12;

function ampleUtilGrafic(ample) {
	return ample - MARGE_ESQUERRE_GRAFIC - MARGE_DRET_GRAFIC;
}

// Mateixa distància per dibuixar els punts i trobar-los amb el punter.
function pasEntrePunts(ample) {
	return ampleUtilGrafic(ample) / (puntsGrafic.length - 1);
}

function dibuixaEscala(context, ample, dalt, alcada, maxim, colors, decimals = 0) {
	context.font = '11px Arial';
	context.textAlign = 'right';
	context.lineWidth = 1;
	for (const part of [0, 0.25, 0.5, 0.75, 1]) {
		const y = dalt + alcada * part;
		const valor = maxim * (1 - part);
		context.strokeStyle = colors.graella;
		context.beginPath();
		context.moveTo(MARGE_ESQUERRE_GRAFIC, y);
		context.lineTo(ample - MARGE_DRET_GRAFIC, y);
		context.stroke();
		context.fillStyle = colors.eixos;
		context.fillText(valor.toFixed(decimals), MARGE_ESQUERRE_GRAFIC - 7, y + 4, MARGE_ESQUERRE_GRAFIC - 9);
	}
	context.textAlign = 'left';
}

//  Gràfics en directe de vídeo i àudio (llenç)

// Dibuixa les dades dels dos participants.
function dibuixaGraficDirecte({
	llenç,
	clauLocal,
	clauRemota,
	escalaMinima,
	indexPunter = -1
}) {
	const mida = preparaLlenç(llenç, 95);
	if (!mida) {
		return;
	}
	const { context, ample, alcada } = mida;
	const colors = colorsGrafic();
	const margeEsquerra = MARGE_ESQUERRE_GRAFIC;
	const margeDreta = MARGE_DRET_GRAFIC;
	const margeSuperior = 12;
	const margeInferior = 24;
	const alcadaGrafic = alcada - margeSuperior - margeInferior;
	if (puntsGrafic.length < 2) {
		context.fillStyle = colors.secundari;
		context.font = '11.5px Arial';
		context.fillText('Esperant connexió activa...', margeEsquerra, margeSuperior + alcadaGrafic / 2);
		return;
	}
	// El valor més alt marca l’escala del gràfic.
	let valorMaxim = escalaMinima;
	for (const punt of puntsGrafic) {
		valorMaxim = Math.max(valorMaxim, punt[clauLocal], punt[clauRemota]);
	}
	valorMaxim = Math.ceil(valorMaxim / 4) * 4;
	const pas = pasEntrePunts(ample);
	function posicioX(index) {
		return margeEsquerra + index * pas;
	}
	function posicioY(valor) {
		return margeSuperior + alcadaGrafic - valor / valorMaxim * alcadaGrafic;
	}

	dibuixaEscala(context, ample, margeSuperior, alcadaGrafic, valorMaxim, colors);
	context.fillStyle = colors.eixos;
	context.font = '11px Arial';
	const alcadaEtiquetesHores = margeSuperior + alcadaGrafic + 17;
	context.textAlign = 'left';
	context.fillText(puntsGrafic[0].hora, margeEsquerra, alcadaEtiquetesHores);
	if (puntsGrafic.length >= 6) {
		const indexCentral = Math.floor((puntsGrafic.length - 1) / 2);
		context.textAlign = 'center';
		context.fillText(puntsGrafic[indexCentral].hora, posicioX(indexCentral), alcadaEtiquetesHores);
	}
	context.textAlign = 'right';
	context.fillText(puntsGrafic[puntsGrafic.length - 1].hora, ample - margeDreta, alcadaEtiquetesHores);
	context.textAlign = 'left';
	const colorLiniaAltre = nomAltre ? colorAltre : colors.neutre;

	function dibuixaLinia(clau, color, gruix) {
		context.strokeStyle = color;
		context.lineWidth = gruix;
		context.beginPath();
		puntsGrafic.forEach((punt, index) => {
			const x = posicioX(index);
			const y = posicioY(punt[clau]);
			if (index === 0) {
				context.moveTo(x, y);
			} else {
				context.lineTo(x, y);
			}
		});
		context.stroke();
	}

	context.setLineDash([5, 4]);
	dibuixaLinia(clauRemota, colorLiniaAltre, 2);
	context.setLineDash([]);
	dibuixaLinia(clauLocal, colorMeu, 2.3);
	if (indexPunter >= 0 && indexPunter < puntsGrafic.length) {
		const punt = puntsGrafic[indexPunter];
		const x = posicioX(indexPunter);
		context.strokeStyle = colors.neutre;
		context.beginPath();
		context.moveTo(x, margeSuperior);
		context.lineTo(x, margeSuperior + alcadaGrafic);
		context.stroke();
		context.fillStyle = colorLiniaAltre;
		context.beginPath();
		context.arc(x, posicioY(punt[clauRemota]), 3.4, 0, Math.PI * 2);
		context.fill();
		context.fillStyle = colorMeu;
		context.beginPath();
		context.arc(x, posicioY(punt[clauLocal]), 3.6, 0, Math.PI * 2);
		context.fill();
	}
}

function buscaPunt(llenç, xPantalla) {
	if (puntsGrafic.length < 2) {
		return null;
	}
	const rectangle = llenç.getBoundingClientRect();
	const pas = pasEntrePunts(rectangle.width);
	if (pas <= 0) {
		return null;
	}
	const xPunter = xPantalla - rectangle.left - MARGE_ESQUERRE_GRAFIC;
	const indexProper = Math.round(xPunter / pas);
	const index = Math.max(0, Math.min(puntsGrafic.length - 1, indexProper));
	return {
		index,
		punt: puntsGrafic[index]
	};
}

const dadesGraficVideo = { llenç: graficVideo, ajuda: ajudaVideo, clauLocal: 'videoMeu', clauRemota: 'videoAltre', escalaMinima: 300 };
const dadesGraficAudio = { llenç: graficAudio, ajuda: ajudaAudio, clauLocal: 'audioMeu', clauRemota: 'audioAltre', escalaMinima: 64 };

function dibuixaGraficVideo() {
	dibuixaGraficDirecte(dadesGraficVideo);
}

function dibuixaGraficAudio() {
	dibuixaGraficDirecte(dadesGraficAudio);
}

// Àudio i vídeo comparteixen els controls de ratolí i tacte.
function preparaGrafic(grafic) {
	const { llenç, ajuda, clauLocal, clauRemota } = grafic;

	function mostraPunt(xPantalla) {
		const puntTrobat = buscaPunt(llenç, xPantalla);
		if (!puntTrobat) {
			return;
		}
		const nom = (nomAltre || 'Altre').slice(0, 8);
		ajuda.textContent = `Tu:${puntTrobat.punt[clauLocal]}k · ${nom}:${puntTrobat.punt[clauRemota]}k`;
		dibuixaGraficDirecte({ ...grafic, indexPunter: puntTrobat.index });
	}

	controlaPunter(llenç, mostraPunt, text => {
		ajuda.textContent = text;
		dibuixaGraficDirecte(grafic);
	});
}

preparaGrafic(dadesGraficVideo);
preparaGrafic(dadesGraficAudio);

// Només cal l’interval horitzontal de cada barra.
let zonesBarres = [];

function dibuixaComparativa(indexBarraPunter = -1) {
	const infoMesura = INFO_MESURES[mesuraVisible];
	titolMesura.textContent = infoMesura.titol;
	const mida = preparaLlenç(graficProva, 185);
	if (!mida) {
		return;
	}
	const { context, ample, alcada } = mida;
	const colors = colorsGrafic();
	const valors = valorsComparativa();
	const margeEsquerra = MARGE_ESQUERRE_GRAFIC;
	const margeSuperior = 22;
	const margeInferior = 24;
	const ampleGrafic = ampleUtilGrafic(ample);
	const alcadaGrafic = alcada - margeSuperior - margeInferior;
	zonesBarres = [];
	if (valors.length === 0) {
		context.fillStyle = colors.secundari;
		context.font = '12px Arial';
		context.fillText('Encara no hi ha dades enregistrades.', margeEsquerra, margeSuperior + alcadaGrafic / 2);
		return;
	}
	let valorMaxim = infoMesura.escalaMinima;
	for (const entrada of valors) {
		valorMaxim = Math.max(valorMaxim, entrada.valor);
	}
	const pas = 4 * Math.pow(10, -infoMesura.decimals);
	valorMaxim = Math.ceil(valorMaxim / pas) * pas;
	dibuixaEscala(context, ample, margeSuperior, alcadaGrafic, valorMaxim, colors, infoMesura.decimals);
	const ampleEspai = ampleGrafic / valors.length;
	const ampleBarra = Math.min(34, ampleEspai * 0.48);
	const colorActiu = colorMesura();
	valors.forEach((entrada, index) => {
		const alcadaBarra = Math.max(4, entrada.valor / valorMaxim * alcadaGrafic);
		const x = margeEsquerra + ampleEspai * index + (ampleEspai - ampleBarra) / 2;
		const y = margeSuperior + alcadaGrafic - alcadaBarra;
		const esPerfilActiu = entrada.clau === perfilActiu;
		zonesBarres.push({ inici: x - 12, final: x + ampleBarra + 12, dades: entrada });
		if (indexBarraPunter === index || esPerfilActiu) {
			context.fillStyle = colorActiu;
		} else {
			context.fillStyle = colors.neutre;
		}
		context.beginPath();
		context.roundRect(x, y, ampleBarra, alcadaBarra, [4, 4, 0, 0]);
		context.fill();
		context.fillStyle = colors.text;
		context.font = '10.5px monospace';
		context.textAlign = 'center';
		context.fillText(`${entrada.valor}`, x + ampleBarra / 2, y - 5, ampleEspai - 3);
		if (esPerfilActiu) {
			context.fillStyle = colorActiu;
		} else {
			context.fillStyle = colors.secundari;
		}
		context.font = '10.5px Arial';
		context.fillText(entrada.nom, x + ampleBarra / 2, margeSuperior + alcadaGrafic + 16, ampleEspai - 3);
	});
	context.textAlign = 'left';
}

function mostraPuntComparativa(xPantalla) {
	if (zonesBarres.length === 0) {
		return;
	}
	const rectangle = graficProva.getBoundingClientRect();
	const xPunter = xPantalla - rectangle.left;
	const indexTrobat = zonesBarres.findIndex(zona => {
		return xPunter >= zona.inici && xPunter <= zona.final;
	});
	const zona = zonesBarres[indexTrobat];
	dibuixaComparativa(indexTrobat);
	if (zona) {
		const { nom, valor, mostres } = zona.dades;
		const unitat = INFO_MESURES[mesuraVisible].unitat;
		ajudaResultat.textContent = `${nom}: ${valor}${unitat} (${mostres}s)`;
	} else {
		ajudaResultat.textContent = '';
	}
}

controlaPunter(graficProva, mostraPuntComparativa, () => {
	ajudaResultat.textContent = '';
	dibuixaComparativa();
});

triaPerfil('off');
