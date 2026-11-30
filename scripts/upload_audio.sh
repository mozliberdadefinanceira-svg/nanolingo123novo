#!/usr/bin/env bash
set -euo pipefail

mkdir -p src/assets/audio
for file in /tmp/nanolingo-audio/sprites/*.mp3; do
  name="$(basename "$file")"
  pointer="src/assets/audio/${name}.asset.json"
  if [[ -s "$pointer" ]]; then
    echo "Already uploaded: $name"
    continue
  fi
  echo "Uploading: $name"
  lovable-assets create --file "$file" --filename "$name" > "$pointer"
done
python3 scripts/generate_audio.py --manifest
