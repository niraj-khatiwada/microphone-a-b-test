#!/bin/bash
cd "$(dirname "$0")" || exit 1
url=http://127.0.0.1:8734/
if curl -fs "$url" | grep -q 'Mic Check'; then
  open "$url"
else
  (sleep 1; open "$url") &
  python3 -m http.server 8734 --bind 127.0.0.1
fi
