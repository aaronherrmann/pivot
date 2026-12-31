#!/bin/sh
# Refreshes the public domain (CC0) list of throwaway email domains.
set -e
cd "$(dirname "$0")/../src/data"
curl -fsS https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf -o new.txt
[ "$(wc -l < new.txt)" -gt 5000 ] || { echo "The list looks incomplete" >&2; rm new.txt; exit 1; }
mv new.txt throwaway-email.txt
