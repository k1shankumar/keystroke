#!/bin/sh
set -eu
cd "$(dirname "$0")/../engine"
export PATH="$HOME/.blood/bin:$PATH"
if command -v brew >/dev/null 2>&1; then
    export PATH="$(brew --prefix)/opt/llvm/bin:$(brew --prefix)/opt/lld/bin:$PATH"
fi
blood build engine --target wasm32-unknown-unknown --emit cdylib --release -o ../public/engine.wasm
