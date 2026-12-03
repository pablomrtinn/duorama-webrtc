//  server/sales.js
//  Estat de les sales i funcions per consultar-lo / modificar-lo.

const MAX_PARTICIPANTS_PER_SALA = 2;
const COLORS_PERFIL = ['#4285f4', '#ea4335', '#34a853', '#fbbc04', '#a142f4', '#24c1e0', '#fa7b17', '#f538a0', '#7f868d'];

function triaColor(colorTriat, colorsOcupats) {
	if (colorTriat && !colorsOcupats.includes(colorTriat)) {
		return colorTriat;
	}
	for (const color of COLORS_PERFIL) {
		if (!colorsOcupats.includes(color)) {
			return color;
		}
	}
	return COLORS_PERFIL[0];
}

function creaSales(senyals) {
	// Cada sala associa l’ID de cada connexió amb les dades del participant.
	const sales = new Map();

	function buscaSala(idSala) {
		return sales.get(idSala);
	}

	function buscaUsuari(client) {
		const sala = buscaSala(client.data.roomId);
		return sala?.get(client.id) || null;
	}

	// Colors que ja té algú dins la sala (perquè no es repeteixin)
	function colorsDeSala(idSala) {
		const sala = buscaSala(idSala);
		if (!sala) {
			return [];
		}
		return Array.from(sala.values()).map(usuari => usuari.color).filter(Boolean);
	}

	// Diu a tothom (inclosos els que encara són al lobby) quins colors estan ocupats a la sala
	function enviaColors(idSala) {
		senyals.emit('room-colors', {
			roomId: idSala,
			takenColors: colorsDeSala(idSala)
		});
	}

	// Un missatge de senyalització només es reenvia si l'emissor i el destinatari
	// són dins la mateixa sala. Així ningú pot escriure a sockets d'altres trucades.
	function sonMateixaSala(client, idDesti) {
		const idSala = client.data.roomId;
		const sala = buscaSala(idSala);
		return Boolean(sala && sala.has(client.id) && sala.has(idDesti));
	}
	function surtSala(client) {
		const idSala = client.data.roomId;
		if (!idSala) {
			return;
		}
		const sala = buscaSala(idSala);
		if (sala) {
			sala.delete(client.id);
			client.to(idSala).emit('user-left', client.id);
			if (sala.size === 0) {
				sales.delete(idSala);
			}
		}
		client.leave(idSala);
		client.data.roomId = null;
		enviaColors(idSala);
	}

	function entraSala(client, {
		roomId: idSala,
		name: nom,
		color,
		cameraEnabled: cameraActiva,
		micEnabled: microActiu
	}) {
		const codiSala = (idSala || '').trim();
		const nomUsuari = (nom || '').trim();
		if (!codiSala || !nomUsuari) {
			return;
		}

		// Si aquest socket ja era en una altra sala, primer en surt
		if (client.data.roomId) {
			surtSala(client);
		}
		if (!sales.has(codiSala)) {
			sales.set(codiSala, new Map());
		}
		const sala = sales.get(codiSala);
		if (sala.size >= MAX_PARTICIPANTS_PER_SALA) {
			client.emit('room-full');
			return;
		}
		const usuarisSala = Array.from(sala.values());
		const nomOcupat = usuarisSala.some(usuari => usuari.name.toLowerCase() === nomUsuari.toLowerCase());
		if (nomOcupat) {
			client.emit('name-taken');
			return;
		}
		const colorsOcupats = usuarisSala.map(usuari => usuari.color);
		const colorUsuari = triaColor(color, colorsOcupats);
		const dadesUsuari = {
			id: client.id,
			name: nomUsuari,
			color: colorUsuari,
			cameraEnabled: Boolean(cameraActiva),
			micEnabled: Boolean(microActiu)
		};
		sala.set(client.id, dadesUsuari);
		client.join(codiSala);
		client.data.roomId = codiSala;

		// El que entra rep les dades de qui ja hi era (o null si és el primer)
		const companySala = usuarisSala[0] || null;
		client.emit('room-joined', {
			roomId: codiSala,
			color: colorUsuari,
			existingUser: companySala
		});

		// El que ja hi era rep l'avís i és qui inicia la connexió WebRTC (crea l'oferta)
		if (companySala) {
			client.to(companySala.id).emit('user-joined', dadesUsuari);
		}
		enviaColors(codiSala);
	}
	return {
		entraSala,
		buscaSala,
		buscaUsuari,
		colorsDeSala,
		sonMateixaSala,
		surtSala
	};
}
module.exports = {
	creaSales
};
