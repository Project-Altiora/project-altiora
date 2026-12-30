S=/tmp/claude-0/s/060437587266/scratchpad
for name in "$@"; do
  f=$(ls $S/people-new/assets/${name%.*}.*.${name##*.} | head -1)
  if [ "${name##*.}" = js ]; then sed -E 's/^[ \t]+//' /home/user/project-altiora/static/$name | grep -v '^//' > $f; else cp /home/user/project-altiora/static/$name $f; fi
  echo "patched $(basename $f)"
done
bash $S/tools/up.sh people-new 4806
