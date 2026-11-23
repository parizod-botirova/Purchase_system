#!/bin/sh
# Roll the JS API back to a previous image tag (a SHA pushed earlier by CD).
#   scripts/rollback.sh <image-tag>
set -eu

TAG="${1:?usage: rollback.sh <image-tag>}"
exec "$(dirname "$0")/deploy.sh" "$TAG"
