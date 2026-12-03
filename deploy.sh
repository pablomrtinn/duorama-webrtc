#!/bin/bash

# Atura el procés que escolta al port indicat i inicia el servidor en segon pla.
# Ús: ./deploy.sh 3020

set -u

PORT="${1:-}"

if [[ -z "$PORT" || ! "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
	echo "Ús: $0 <port>"
	echo "Exemple: $0 3020"
	exit 1
fi

CARPETA_PROJECTE="$(cd "$(dirname "$0")" && pwd)"
cd "$CARPETA_PROJECTE" || exit 1

if [[ ! -f "server.js" ]]; then
	echo "Error: no s'ha trobat server.js a $CARPETA_PROJECTE"
	exit 1
fi

if ! command -v lsof >/dev/null 2>&1; then
	echo "Error: cal tenir lsof instal·lat per identificar el procés del port."
	exit 1
fi

echo "Comprovant el port $PORT..."

PROCESSOS="$(lsof -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null || true)"

if [[ -n "$PROCESSOS" ]]; then
	for PID in $PROCESSOS; do
		USUARI_PROCES="$(ps -o user= -p "$PID" 2>/dev/null | xargs)"

		if [[ "$USUARI_PROCES" != "$USER" ]]; then
			echo "Error: el port $PORT està ocupat pel PID $PID (usuari: ${USUARI_PROCES:-desconegut})."
			echo "No s'ha aturat perquè no és un procés del teu usuari."
			exit 1
		fi

		echo "Aturant el procés $PID..."
		kill "$PID" 2>/dev/null || true
	done

	# Esperar que els processos alliberin el port.
	for _ in {1..5}; do
		sleep 1
		PROCESSOS_RESTANTS="$(lsof -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null || true)"
		[[ -z "$PROCESSOS_RESTANTS" ]] && break
	done

	PROCESSOS_RESTANTS="$(lsof -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null || true)"
	if [[ -n "$PROCESSOS_RESTANTS" ]]; then
		echo "Error: el port $PORT continua ocupat. No s'iniciarà un altre servidor."
		exit 1
	fi
else
	echo "No hi havia cap procés escoltant al port $PORT."
fi

FITXER_LOG="server-${PORT}.log"
FITXER_PID=".server-${PORT}.pid"

echo "Iniciant el servidor al port $PORT..."

PORT="$PORT" nohup node server.js > "$FITXER_LOG" 2>&1 < /dev/null &
PID_SERVIDOR=$!

echo "$PID_SERVIDOR" > "$FITXER_PID"

sleep 2

if kill -0 "$PID_SERVIDOR" 2>/dev/null; then
	echo "Servidor iniciat en segon pla."
	echo "PID: $PID_SERVIDOR"
	echo "Port: $PORT"
	echo "Log: $FITXER_LOG"
	echo "Per veure el log: tail -f $FITXER_LOG"
else
	echo "Error: el servidor no s'ha pogut iniciar. Consulta $FITXER_LOG"
	rm -f "$FITXER_PID"
	exit 1
fi
