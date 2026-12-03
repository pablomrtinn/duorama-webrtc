#!/bin/bash

# Atura el servidor desplegat (detectant el port o indicant-lo) i esborra els logs.
# Ús: ./stop.sh [port]

cd "$(dirname "$0")" || exit 1

# Si passes un port el fa servir; si no, el treu dels fitxers .pid i .log
if [ -n "$1" ]; then
	PORTS="$1"
else
	PORTS=$(ls .server-*.pid server-*.log 2>/dev/null | tr -cd '0-9\n' | sort -u)
fi

if [ -z "$PORTS" ]; then
	rm -f nohup.out
	echo "No s'ha trobat cap servidor desplegat. Ús: $0 [port]"
	exit 1
fi

for PORT in $PORTS; do
	if ! [[ "$PORT" =~ ^[0-9]+$ ]] || [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
		echo "Port no vàlid: $PORT"
		continue
	fi

	PROCESSOS=$(lsof -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)

	if [ -n "$PROCESSOS" ]; then
		for PID in $PROCESSOS; do
			PROPIETARI=$(ps -o user= -p "$PID" 2>/dev/null | xargs)
			if [ "$PROPIETARI" != "$USER" ]; then
				echo "Error: el port $PORT pertany a $PROPIETARI. No s'ha aturat."
				continue 2
			fi

			kill "$PID" 2>/dev/null
		done

		# Si després d'1 segon encara segueix obert, el tanquem a la força
		sleep 1
		PROCESSOS_RESTANTS=$(lsof -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)
		if [ -n "$PROCESSOS_RESTANTS" ]; then
			kill -9 $PROCESSOS_RESTANTS 2>/dev/null
		fi
	fi

	rm -f ".server-${PORT}.pid" "server-${PORT}.log"
	echo "Port $PORT aturat i logs eliminats."
done

rm -f nohup.out