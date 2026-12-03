#!/bin/bash
# =============================================================
#  netem.sh — Simula xarxes dolentes per provar la videotrucada
#
#  Ús:  sudo ./netem.sh <perfil> [interfície|auto] [ip_destí]
#
#  - interfície: targeta de xarxa on s'aplica (p. ex. wlan0, eth0, lo).
#                Amb "auto" o sense indicar-la, es detecta sola.
#  - ip_destí:   IP del dispositiu que rep (p. ex. el mòbil Android).
#                Si s'indica, NOMÉS es limita el trànsit cap a aquesta IP.
#                Si no, es limita tot el trànsit de l'àmbit escollit.
#
#  IMPORTANT: per defecte només es limita el trànsit UDP, que és el que fa servir
#  WebRTC per a l'àudio i el vídeo. El trànsit TCP (Socket.IO: senyalització,
#  càrrega de la pàgina) NO es toca. Si també el limitem, l'oferta/resposta i els
#  candidats ICE arriben tard o es perden i la connexió WebRTC ni tan sols s'arriba
#  a establir amb els perfils durs.
#  Per limitar TOT el trànsit: sudo NETEM_SCOPE=all ./netem.sh <perfil>
#
#  NOTA: netem només actua sobre els paquets que SURTEN de la interfície.
#  Per tant, només es degrada el sentit PC -> dispositiu remot.
# =============================================================

PERFIL=${1:-help}
ABAST=${NETEM_SCOPE:-udp}      # "udp" (per defecte) o "all"
DESTI=${3:-}                   # IP de destí (opcional)


# -------------------------------------------------------------
#  Ajuda
# -------------------------------------------------------------
mostra_ajuda() {
	echo "Ús: sudo ./netem.sh <perfil> [interfície|auto] [ip_destí]"
	echo ""
	echo "Perfils disponibles:"
	echo "  off:                Treu totes les limitacions (xarxa normal)"
	echo "  wifi:               Wi-Fi normal (15ms de retard, 0.2% de pèrdua)"
	echo "  4g:                 Mòbil 4G (45ms de retard, 1% de pèrdua, límit 2 Mbps)"
	echo "  3g:                 Mòbil 3G (120ms de retard, 3% de pèrdua, límit 500 kbps)"
	echo "  congested:          Xarxa saturada (220ms de retard, 8% de pèrdua, límit 250 kbps)"
	echo "  low-fps:            Ample de banda mínim (180ms de retard, 10% pèrdua, límit 45 kbps -> força FPS molt baixos)"
	echo "  super-congested:    Molt malament (450ms de retard, 22% de pèrdua, límit 90 kbps)"
	echo "  satellite:          Satèl·lit (600ms de retard, 2% de pèrdua, límit 1 Mbps)"
	echo "  status:             Mira què hi ha aplicat ara mateix (amb comptadors)"
	echo "  help:               Mostra aquesta ajuda"
	echo ""
	echo "Exemples:"
	echo "  sudo ./netem.sh 3g                          (interfície detectada automàticament)"
	echo "  sudo ./netem.sh 3g wlan0 192.168.1.50       (només el trànsit UDP cap al mòbil)"
	echo "  sudo ./netem.sh low-fps lo                  (si fas proves dins del mateix PC)"
	echo "  sudo ./netem.sh off wlan0"
	echo "  sudo NETEM_SCOPE=all ./netem.sh 3g          (limita també el trànsit TCP)"
}

if [ "$PERFIL" = "help" ] || [ "$PERFIL" = "-h" ] || [ "$PERFIL" = "--help" ]; then
	mostra_ajuda
	exit 0
fi


# -------------------------------------------------------------
#  Validar l'IP de destí (si n'hi ha)
# -------------------------------------------------------------
if [ -n "$DESTI" ] && ! [[ "$DESTI" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
	echo "Error: '$DESTI' no sembla una adreça IPv4 vàlida."
	exit 1
fi


# -------------------------------------------------------------
#  Detectar la targeta de xarxa
# -------------------------------------------------------------
# Si s'indica una IP de destí, agafem la interfície per on surt el trànsit cap a ella.
# Si no, la que s'usa per sortir a Internet.
# Cerquem la paraula "dev" i agafem la següent: així funciona tant si la sortida
# porta "via <gateway>" com si no.
detecta_interficie() {
	local objectiu="${DESTI:-1.1.1.1}"
	ip route get "$objectiu" 2>/dev/null | awk '{for (i = 1; i < NF; i++) if ($i == "dev") { print $(i + 1); exit }}'
}

if [ -z "$2" ] || [ "$2" = "auto" ]; then
	INTERFICIE=$(detecta_interficie)
else
	INTERFICIE="$2"
fi

if [ -z "$INTERFICIE" ]; then
	echo "Error: no he pogut detectar la targeta de xarxa."
	echo "Indica-la a mà: sudo ./netem.sh $PERFIL <interfície>   (p. ex. eth0, wlan0 o lo)"
	exit 1
fi


# -------------------------------------------------------------
#  Comprovacions prèvies
# -------------------------------------------------------------
if ! command -v tc >/dev/null 2>&1; then
	echo "Error: no existeix l'ordre 'tc'. Instal·la el paquet iproute2."
	exit 1
fi

if [ "$PERFIL" != "status" ] && [ "$EUID" -ne 0 ]; then
	echo "Error: Aquest script s'ha d'executar amb sudo."
	echo "Prova amb: sudo ./netem.sh $PERFIL"
	exit 1
fi


# -------------------------------------------------------------
#  Aplicar i treure limitacions
# -------------------------------------------------------------
treu_limits() {
	tc qdisc del dev "$INTERFICIE" root 2>/dev/null || true
}

# Aplica els paràmetres de netem ($1) segons l'àmbit i el destí escollits.
aplica_netem() {
	local parametres="$1"

	treu_limits

	# Cas senzill: tot el trànsit de la interfície passa per netem
	if [ "$ABAST" = "all" ] && [ -z "$DESTI" ]; then
		tc qdisc add dev "$INTERFICIE" root netem $parametres || return 1
		return 0
	fi

	# Cas amb filtre (només UDP i/o només un destí concret):
	#  - Muntem un "prio" amb 3 cues i enviem tot el trànsit per defecte a la 1:1 (sense limitar).
	#  - Un filtre desvia el trànsit escollit cap a la cua 1:3, que sí té netem.
	tc qdisc add dev "$INTERFICIE" root handle 1: prio bands 3 priomap 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 || return 1
	tc qdisc add dev "$INTERFICIE" parent 1:3 handle 30: netem $parametres || return 1

	# Condicions del filtre IPv4
	local condicions_ipv4=""
	if [ "$ABAST" = "udp" ]; then
		condicions_ipv4="match ip protocol 17 0xff"
	fi
	if [ -n "$DESTI" ]; then
		condicions_ipv4="$condicions_ipv4 match ip dst $DESTI/32"
	fi

	tc filter add dev "$INTERFICIE" protocol ip parent 1: prio 1 u32 $condicions_ipv4 flowid 1:3 || return 1

	# IPv6: només si no s'ha indicat un destí IPv4 concret
	if [ -z "$DESTI" ]; then
		tc filter add dev "$INTERFICIE" protocol ipv6 parent 1: prio 2 u32 match ip6 protocol 17 0xff flowid 1:3 2>/dev/null || true
	fi
}

# Aplica un perfil i mostra el missatge de confirmació.
# $1 = nom per mostrar, $2 = paràmetres de netem, $3 = comentari opcional
aplica_perfil() {
	local nom="$1"
	local parametres="$2"
	local comentari="$3"
	local text_abast="àmbit: $ABAST"
	if [ -n "$DESTI" ]; then
		text_abast="$text_abast, destí: $DESTI"
	fi

	if aplica_netem "$parametres"; then
		echo "[OK] Perfil $nom aplicat a $INTERFICIE ($text_abast)${comentari:+ $comentari}"
		echo "     netem: $parametres"
	else
		echo "Error: no s'ha pogut aplicar el perfil $nom a $INTERFICIE."
		treu_limits
		exit 1
	fi
}


# -------------------------------------------------------------
#  Perfils
#
#  "limit" és la mida màxima de la cua de netem, en paquets. Inclou els
#  paquets que esperen el retard, per això s'ha dimensionat com:
#      (paquets per segon a la velocitat limitada x retard) + una cua petita
#  (calculat amb paquets d'uns 1200 bytes). Sense "limit", netem accepta fins a
#  1000 paquets i amb "rate" baix s'acumulen segons de buffer (bufferbloat).
# -------------------------------------------------------------
case "$PERFIL" in
	off|fibra)
		treu_limits
		echo "[OK] Xarxa normal restaurada a $INTERFICIE."
		;;

	wifi)
		aplica_perfil "WI-FI" "delay 15ms 5ms loss 0.2%"
		;;

	4g)
		aplica_perfil "4G" "delay 45ms 15ms loss 1% rate 2mbit limit 60"
		;;

	3g)
		aplica_perfil "3G" "delay 120ms 30ms loss 3% rate 500kbit limit 40"
		;;

	congested)
		aplica_perfil "CONGESTED" "delay 220ms 60ms loss 8% rate 250kbit limit 30"
		;;

	low-fps)
		aplica_perfil "LOW-FPS" "delay 180ms 40ms loss 10% rate 45kbit limit 12" "(45 kbps -> força caiguda dràstica de FPS)"
		;;

	super-congested)
		aplica_perfil "SUPER-CONGESTED" "delay 450ms 150ms loss 22% rate 90kbit limit 16"
		;;

	satellite)
		aplica_perfil "SATELLITE" "delay 600ms 50ms loss 2% rate 1mbit limit 100" "(molta latència, ample de banda decent)"
		;;

	status)
		echo "Estat actual de la xarxa a $INTERFICIE:"
		echo ""
		echo "--- Cues i comptadors (sent / dropped) ---"
		tc -s qdisc show dev "$INTERFICIE"
		echo ""
		echo "--- Filtres ---"
		tc filter show dev "$INTERFICIE" 2>/dev/null
		;;

	*)
		echo "Error: No existeix el perfil '$PERFIL'."
		echo ""
		mostra_ajuda
		exit 1
		;;
esac