#!/bin/bash

# Instal·lació completa de la videotrucada

set -e

CARPETA_PROJECTE="$(cd "$(dirname "$0")" && pwd)"
cd "$CARPETA_PROJECTE"

echo "=========================================="
echo " Instal·lació de la videotrucada"
echo "=========================================="

# Comprovar Node.js i npm
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
	echo "ERROR: Cal tenir Node.js 18 o superior i npm instal·lats."
	echo "Instal·la Node.js i torna a executar ./install.sh."
	exit 1
fi

VERSIO_NODE="$(node -p "Number(process.versions.node.split('.')[0])")"
if [ "$VERSIO_NODE" -lt 18 ]; then
	echo "ERROR: Cal Node.js 18 o superior. Tens la versió $(node --version)."
	exit 1
fi

echo "Node.js: $(node --version)"
echo "npm:     $(npm --version)"
echo

# Comprovar OpenSSL
if ! command -v openssl >/dev/null 2>&1; then
	echo "OpenSSL no està instal·lat."
	if command -v apt-get >/dev/null 2>&1; then
		echo "Instal·lant OpenSSL..."
		if [ "$(id -u)" -eq 0 ]; then
			apt-get update
			apt-get install -y openssl
		elif command -v sudo >/dev/null 2>&1; then
			sudo apt-get update
			sudo apt-get install -y openssl
		else
			echo "ERROR: Cal instal·lar OpenSSL manualment: sudo apt install openssl"
			exit 1
		fi
	else
		echo "ERROR: Instal·la OpenSSL i torna a executar ./install.sh."
		exit 1
	fi
fi

echo "OpenSSL: $(openssl version)"
echo

# Instal·lar dependències de Node.js
if [ -f package-lock.json ]; then
	echo "Instal·lant dependències del projecte..."
	npm ci
else
	echo "No hi ha package-lock.json. Executant npm install..."
	npm install
fi

echo

# Crear certificats HTTPS si encara no existeixen
if [ ! -f certs/key.pem ] || [ ! -f certs/cert.pem ]; then
	echo "Generant els certificats HTTPS locals..."
	npm run cert
else
	echo "Els certificats HTTPS ja existeixen. No es modificaran."
fi

# Assegurar permisos restrictius per a la clau privada
if [ -f certs/key.pem ]; then
	chmod 600 certs/key.pem
fi

echo
echo "=========================================="
echo " Instal·lació completada correctament"
echo "=========================================="
echo "Per iniciar el servidor: npm start"
echo "Servidor: https://ubiwan.epsevg.upc.edu:3020 (si la configuració ho permet)"
echo
echo "NOTA: el certificat és autofirmat; el navegador pot mostrar un avís de seguretat."
