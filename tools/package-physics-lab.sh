#!/usr/bin/env bash
set -euo pipefail
dest="${1:-_site}"
npm install --no-save --package-lock=false --ignore-scripts three@0.180.0 @dimforge/rapier3d-compat@0.12.0 playwright@1.51.1 jolt-physics@1.1.2
mkdir -p "$dest/experiments/vendor" "$dest/src/physics" "$dest/src/view3d"
cp experiments/physics-lab.html experiments/physics-lab.js experiments/jolt-lab.html experiments/jolt-lab.js "$dest/experiments/"
cp src/physics/lab-model.js src/physics/surface.js src/physics/stroke-cycle.js "$dest/src/physics/"
cp src/view3d/geometry.js "$dest/src/view3d/"
cp node_modules/three/build/three.module.js node_modules/three/build/three.core.js "$dest/experiments/vendor/"
cp node_modules/@dimforge/rapier3d-compat/rapier.es.js "$dest/experiments/vendor/"
cp node_modules/three/LICENSE "$dest/experiments/vendor/THREE-LICENSE.txt"
# The npm tarball may use LICENSE or LICENSE.txt; retain all supplied license notices.
find node_modules/@dimforge/rapier3d-compat -maxdepth 1 -iname 'license*' -exec cp {} "$dest/experiments/vendor/" \;
cp node_modules/jolt-physics/dist/jolt-physics.wasm-compat.js "$dest/experiments/vendor/"
cp node_modules/jolt-physics/LICENSE "$dest/experiments/vendor/JOLT-LICENSE.txt"
test -s "$dest/experiments/vendor/rapier.es.js"
test -s "$dest/experiments/vendor/jolt-physics.wasm-compat.js"
