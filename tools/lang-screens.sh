S=/tmp/claude-0/s/060437587266/scratchpad; cd $S
size=$1; shift
for l in "$@"; do echo $l; done | xargs -P 3 -I{} node tools/screens.js five/l/{} $size chromium http://127.0.0.1:4820/{}/ 0,1,2,3
