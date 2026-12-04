#!/bin/sh
# Builds the original C latin.c and matching.c into a small program and
# records their results, for the shared TypeScript ports' tests
# (src/engine/algorithms/latin.spec.ts).
#
# Usage: tools/c-reference/generate-fixtures.sh [path-to-original-puzzles-repo]
# Needs: gcc, node. Default puzzles path: ../puzzles (sibling folder).

set -e

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
PUZZLES="${1:-$ROOT/../puzzles}"
BUILD="$HERE/build"
OUT="$ROOT/src/engine/algorithms/testing/latin-reference.json"

mkdir -p "$BUILD" "$(dirname "$OUT")"
gcc -O2 -std=c99 -I"$PUZZLES" -o "$BUILD/latin-reference" \
    "$HERE/latin-reference.c" \
    "$PUZZLES/latin.c" "$PUZZLES/matching.c" "$PUZZLES/tree234.c" \
    "$PUZZLES/random.c" "$PUZZLES/malloc.c" "$PUZZLES/misc.c" \
    "$PUZZLES/nullfe.c"

# Seeds: a fixed mix of short seeds and 15-digit seeds like the apps make.
SEEDS=""
i=1
while [ $i -le 8 ]; do
    SEEDS="$SEEDS $i $((i * 7919))$((i * 104729))31337"
    i=$((i + 1))
done

TSV="$BUILD/reference.tsv"
"$BUILD/latin-reference" $SEEDS > "$TSV"

# Grids are written as digit strings (o is at most 9); each puzzle is
# recorded once, with the solver's result and grid for maxdiff 0..4.
node -e '
const fs = require("fs");
const nums = (s) => s === "" ? [] : s.split(",").map(Number);
const digits = (s) => s.split(",").join("");
const out = { squares: [], solves: [], matchings: [] };
for (const line of fs.readFileSync(process.argv[1], "utf8").trim().split(/\r?\n/)) {
  const f = line.split("\t");
  if (f[0] === "square") {
    out.squares.push({ o: +f[1], seed: f[2], square: digits(f[3]) });
  } else if (f[0] === "solve") {
    if (+f[3] === 0)
      out.solves.push({ o: +f[1], seed: f[2], puzzle: digits(f[5]), results: [], grids: [] });
    const solve = out.solves[out.solves.length - 1];
    solve.results.push(+f[4]);
    solve.grids.push(digits(f[6]));
  } else if (f[0] === "match") {
    out.matchings.push({ nl: +f[1], nr: +f[2], seed: f[3], count: +f[4],
                         left: nums(f[5]), witness: nums(f[6]).map(Boolean),
                         randomCount: +f[7], randomLeft: nums(f[8]) });
  }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out) + "\n");
console.log(out.squares.length + " squares, " + out.solves.length +
            " puzzles solved at 5 levels, " + out.matchings.length +
            " matchings written to " + process.argv[2]);
' "$TSV" "$OUT"
