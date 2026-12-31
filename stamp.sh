#!/bin/sh
# Run this before every commit that changes a script or the stylesheet.
# Browsers keep old copies for a few minutes. Tagging every address in index.html with a version makes
# a new page load only the files that belong to it, never a mix of old and new.
cd "$(dirname "$0")" || exit 1
version=$(cat style.css js/*.js js/games/*.js | sha256sum | cut -c1-8)
sed -E "s/\?v=[0-9a-z]+/?v=$version/g" index.html > index.html.new && mv index.html.new index.html
echo "Stamped version $version"
