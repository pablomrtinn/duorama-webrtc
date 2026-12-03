// Inicia el servidor i connecta les sales amb Socket.IO.
// Serveix la pàgina i reenvia la senyalització WebRTC.

const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { creaSales } = require('./server/sales');
const { escoltaClients } = require('./server/senyals');

const PORT = process.env.PORT || 3000;

// HTTPS (opcional). Si existeixen certs/key.pem i certs/cert.pem el servidor arrenca en HTTPS.
// Es poden indicar altres rutes amb les variables d'entorn SSL_KEY i SSL_CERT.
const CARPETA_CERTIFICATS = path.join(__dirname, 'certs');
const RUTA_CLAU = process.env.SSL_KEY || path.join(CARPETA_CERTIFICATS, 'key.pem');
const RUTA_CERTIFICAT = process.env.SSL_CERT || path.join(CARPETA_CERTIFICATS, 'cert.pem');
const CONTRASENYA_CERTIFICAT = process.env.SSL_PASSPHRASE || undefined;
const HTTPS_DEMANAT = Boolean(process.env.SSL_KEY || process.env.SSL_CERT);

function creaServidor(aplicacio) {
	const hiHaCertificat = fs.existsSync(RUTA_CLAU) && fs.existsSync(RUTA_CERTIFICAT);

	// Si l'usuari ha demanat HTTPS explícitament però falten fitxers, millor aturar-se que
	// caure en silenci a HTTP.
	if (HTTPS_DEMANAT && !hiHaCertificat) {
		throw new Error(`No es troben els fitxers del certificat:\n  key:  ${RUTA_CLAU}\n  cert: ${RUTA_CERTIFICAT}`);
	}
	if (!hiHaCertificat) {
		return {
			servidor: http.createServer(aplicacio),
			protocol: 'http'
		};
	}
	const servidor = https.createServer({
		key: fs.readFileSync(RUTA_CLAU),
		cert: fs.readFileSync(RUTA_CERTIFICAT),
		passphrase: CONTRASENYA_CERTIFICAT
	}, aplicacio);
	return {
		servidor,
		protocol: 'https'
	};
}

function ipServidor() {
	if (process.env.SERVER_IP) {
		return process.env.SERVER_IP;
	}
	for (const adreces of Object.values(os.networkInterfaces())) {
		for (const adreca of adreces) {
			if (adreca.family === 'IPv4' && !adreca.internal) {
				return adreca.address;
			}
		}
	}
	return '127.0.0.1';
}

const aplicacio = express();
const { servidor, protocol } = creaServidor(aplicacio);
const senyals = new Server(servidor);
const sales = creaSales(senyals);
aplicacio.use(express.static(path.join(__dirname, 'public')));
escoltaClients(senyals, sales);
servidor.listen(PORT, () => {
	const ip = ipServidor();
	console.log(`Servidor actiu (${protocol.toUpperCase()}) al port ${PORT}: ${protocol}://${ip}:${PORT}`);
});
