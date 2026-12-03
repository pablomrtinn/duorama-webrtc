//  server/senyals.js
//  Esdeveniments de cada client: lobby, senyalització WebRTC i
//  estat de càmera/micròfon.

function escoltaClients(senyals, sales) {
	const {
		buscaSala,
		buscaUsuari,
		colorsDeSala,
		sonMateixaSala,
		entraSala,
		surtSala
	} = sales;
	senyals.on('connection', client => {
		// ----- Lobby -----

		client.on('get-room-colors', idSala => {
			const codiSala = typeof idSala === 'string' ? idSala.trim() : '';
			client.emit('room-colors', {
				roomId: codiSala,
				takenColors: colorsDeSala(codiSala)
			});
		});
		client.on('join-room', dades => entraSala(client, dades || {}));
		client.on('leave-room', () => surtSala(client));
		client.on('disconnect', () => surtSala(client));

		// ----- Senyalització WebRTC (només reenviem) -----

		client.on('offer', ({
			to: desti,
			offer: oferta
		}) => {
			const usuari = buscaUsuari(client);
			if (!usuari || !desti || !sonMateixaSala(client, desti)) {
				return;
			}
			senyals.to(desti).emit('offer', {
				from: client.id,
				name: usuari.name,
				color: usuari.color,
				cameraEnabled: usuari.cameraEnabled,
				micEnabled: usuari.micEnabled,
				offer: oferta
			});
		});
		client.on('answer', ({
			to: desti,
			answer: resposta
		}) => {
			if (!desti || !sonMateixaSala(client, desti)) {
				return;
			}
			senyals.to(desti).emit('answer', {
				from: client.id,
				answer: resposta
			});
		});
		client.on('ice-candidate', ({
			to: desti,
			candidate: candidat
		}) => {
			if (!desti || !sonMateixaSala(client, desti)) {
				return;
			}
			senyals.to(desti).emit('ice-candidate', {
				from: client.id,
				candidate: candidat
			});
		});

		// ----- Estat de càmera/micròfon -----

		client.on('media-state', ({
			roomId: idSala,
			to: desti,
			cameraEnabled: cameraActiva,
			micEnabled: microActiu
		}) => {
			const idSalaActiva = idSala || client.data.roomId;
			const sala = buscaSala(idSalaActiva);
			// Qui entri més tard rebrà l’últim estat conegut del participant.
			const usuari = sala?.get(client.id);
			if (usuari) {
				if (typeof cameraActiva === 'boolean') {
					usuari.cameraEnabled = cameraActiva;
				}
				if (typeof microActiu === 'boolean') {
					usuari.micEnabled = microActiu;
				}
			}
			const missatge = {
				from: client.id,
				cameraEnabled: cameraActiva,
				micEnabled: microActiu
			};
			if (desti) {
				if (sonMateixaSala(client, desti)) {
					senyals.to(desti).emit('media-state', missatge);
				}
			} else if (idSalaActiva) {
				client.to(idSalaActiva).emit('media-state', missatge);
			}
		});
	});
}
module.exports = {
	escoltaClients
};
