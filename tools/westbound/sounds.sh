#!/bin/sh
# The two sounds Westbound has of its own, put together from the recordings it shares with Settlers:
#   train  puffs of steam (short bursts of the whoosh) over the knock of wheels, speeding away
#   wagon  a wooden wagon rumbling and knocking along
# Run from the repository's root; needs ffmpeg.
set -e
cd web/games/westbound/sounds
puff=""; mix=""; i=0
for at in 0 260 500 720 930 1130 1320 1505 1685 1860; do
  puff="$puff[1:a]atrim=0.12:0.34,asetpts=PTS-STARTPTS,highpass=f=300,lowpass=f=3800,afade=t=in:d=0.012,afade=t=out:st=0.05:d=0.17,volume=$([ $((i % 2)) = 0 ] && echo 7 || echo 5),adelay=$at:all=1[p$i];"
  puff="$puff[0:a]atrim=0:0.2,asetpts=PTS-STARTPTS,lowpass=f=900,volume=0.7,adelay=$((at + 30)):all=1[k$i];"
  mix="$mix[p$i][k$i]"; i=$((i + 1))
done
ffmpeg -v error -y -i land1.mp3 -i whoosh1.mp3 -filter_complex "$puff${mix}amix=inputs=$((i * 2)):normalize=0,afade=t=out:st=1.4:d=0.75,alimiter=limit=0.7" -ac 1 -b:a 96k train.mp3
puff=""; mix=""; i=0
for at in 0 170 390 560 800 960 1190 1370; do
  puff="$puff[$((i % 3)):a]atrim=0:0.25,asetpts=PTS-STARTPTS,lowpass=f=1500,volume=0.5,adelay=$at:all=1[k$i];"; mix="$mix[k$i]"; i=$((i + 1))
done
ffmpeg -v error -y -i road1.mp3 -i road2.mp3 -i road3.mp3 -filter_complex "$puff${mix}amix=inputs=$i:normalize=0,afade=t=out:st=1.1:d=0.5,alimiter=limit=0.6" -ac 1 -b:a 96k wagon.mp3
