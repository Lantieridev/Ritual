#!/bin/sh
# Fails if a tracked file (as staged) looks like it holds a secret. Prints file names only, never the value.
cd "$(git rev-parse --show-toplevel)" || exit 1
pattern='[0-9]{8,10}:[A-Za-z0-9_-]{35}|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,}|AIza[A-Za-z0-9_-]{35}|AKIA[A-Z0-9]{16}|sk-[A-Za-z0-9_-]{32,}|-----BEGIN [A-Z ]*PRIVATE KEY-----'
found=$(git grep --cached -IlE -e "$pattern" -- . ':!.githooks/secrets.sh' ':!**/__fixtures__/**')
case $? in
  0) echo "Possible secret in:"; echo "$found"; exit 1 ;;
  1) exit 0 ;;
  *) echo "secret scan could not run"; exit 1 ;;
esac
