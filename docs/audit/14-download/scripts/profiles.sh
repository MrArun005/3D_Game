#!/bin/bash
# profiles.sh <dist> <tag> <port> : one first visit at each line speed, one after another (they would steal each other's processor)
D=$1; T=$2; P=$3; cd "$(dirname "$0")"
run() { node pages-server.mjs $D $P $2 $3 /tmp/$T-$1.jsonl > /dev/null 2>&1 & K=$!; sleep 1.5; timeout 200 node boot.mjs $P ../raw/$T-$1.json --stub --wait=${5:-25} $4 | cut -c1-420; kill $K; sleep .5; P=$((P+1)); }
for w in ${4:-phone 20 100}; do case $w in
phone) run phone4g 9 170 "--phone" 45;;       # WebPageTest's "4G": 9 Mbit, 170 ms
slow) run slow4g 1.6 150 "--phone" 5;;         # Lighthouse's "slow 4G": 1.6 Mbit, 150 ms
20) run mbit20 20 40 "--q=?quality=balanced";;
100) run mbit100 100 20 "--q=?quality=balanced";;
free) run free 0 0 "--q=?quality=balanced";;
esac; done
