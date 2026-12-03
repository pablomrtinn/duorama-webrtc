#!/bin/bash

# Neteja de les dependències i dels certificats locals de la videotrucada

set -e

CARPETA_PROJECTE="$(cd "$(dirname "$0")" && pwd)"
cd "$CARPETA_PROJECTE"

echo "=========================================="
echo " Neteja de la videotrucada"
echo "=========================================="
echo

# Eliminar les dependències locals de Node.js
if [ -d "node_modules" ]; then
	echo "Eliminant node_modules..."
	rm -rf node_modules
else
	echo "No hi ha node_modules."
fi

echo

# Preguntar abans d'eliminar els certificats
if [ -f "certs/key.pem" ] || [ -f "certs/cert.pem" ]; then
	read -r -p "Vols eliminar els certificats HTTPS de certs/? [s/N] " resposta || resposta=''

	case "$resposta" in
		[sS]|[sS][iI])
			rm -f certs/key.pem certs/cert.pem

			# Eliminar la carpeta només si ara està buida
			rmdir certs 2>/dev/null || true
			echo "Certificats eliminats."
			;;
		*)
			echo "Es conserven els certificats."
			;;
	esac
else
	echo "No s'han trobat certificats HTTPS."
fi

echo
echo "=========================================="
echo " Neteja completada"
echo "=========================================="
echo "Per tornar a instal·lar el projecte: ./install.sh"
echo
echo "Nota: no s'ha desinstal·lat Node.js, npm ni OpenSSL del sistema."
echo "Tampoc s'han eliminat package.json ni package-lock.json."
