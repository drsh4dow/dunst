#!/bin/sh
set -eu
out=${1:?usage: pack.sh <output directory>}
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../.." && pwd)
version=$("$here/../dunst" --version | cut -d' ' -f2)
grep -q "\"version\": \"$version\"" "$here/package.json" || { echo "pack: release/package.json does not match dunst $version" >&2; exit 1; }
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$out" "$stage/package/bin"
(cd "$root" && git ls-files -co --exclude-standard templates | while read -r file; do [ ! -e "$file" ] || printf '%s\n' "$file"; done | tar -cf - -T -) | tar -xf - -C "$stage/package"
find "$stage/package/templates" -name .gitignore | while read -r file; do mv "$file" "${file%.gitignore}_gitignore"; done
install -m 755 "$here/../dunst" "$stage/package/bin/dunst"
install -m 644 "$here/package.json" "$root/LICENSE" "$root/README.md" "$stage/package/"
find "$stage/package" -type d -exec chmod 755 {} +
find "$stage/package/templates" -type f -exec chmod 644 {} +
name="dunst-$version-linux-x64.tgz"
tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner -cf - -C "$stage" package | gzip -9n > "$out/$name"
(cd "$out" && sha256sum "$name" > "$name.sha256" && cat "$name.sha256")
