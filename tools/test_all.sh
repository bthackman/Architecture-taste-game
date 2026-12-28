#!/bin/sh
# Runs every check at once (about a third of the time of running them in turn). Build first.
# Usage: tools/test_all.sh [--chrome /path/to/chrome]
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d); pids=''
run(){ name=$1; shift; ( "$@" >"$out/$name.log" 2>&1; echo $? >"$out/$name.code" ) & pids="$pids $!"; }
for part in main rest v42; do run "app-$part" python3 tools/test_app.py --only $part --shots "$out/shots-$part" "$@"; done
run astra python3 tools/test_astra.py "$@"
run drawing python3 tools/test_drawing_app.py "$@"
for t in tools/test_*.js; do run "$(basename "$t" .js)" node "$t"; done
run sim-classic node tools/sim_schedule.js 365 1 0.25
run sim-studio node tools/sim_schedule.js 365 3 0.25 --studio
wait $pids
bad=0
for c in "$out"/*.code; do n=$(basename "$c" .code)
  if [ "$(cat "$c")" = 0 ]; then echo "ok    $n  $(grep -E 'checks passed' "$out/$n.log" | tail -1)"
  else bad=1; echo "FAIL  $n"; grep -E '^FAIL|Error|error' "$out/$n.log" | head -20 || tail -5 "$out/$n.log"; fi
done
echo "logs: $out"; exit $bad
