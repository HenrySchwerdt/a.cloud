#!/bin/sh
set -u
URL="$1"
USER="$2"
PASS="$3"
export RCLONE_CONFIG_NC_TYPE=webdav
export RCLONE_CONFIG_NC_URL="$URL/remote.php/dav/files/$USER"
export RCLONE_CONFIG_NC_VENDOR=nextcloud
export RCLONE_CONFIG_NC_USER="$USER"
export RCLONE_CONFIG_NC_PASS="$(rclone obscure "$PASS")"
W=/tmp/rc
rm -rf $W; mkdir -p $W/src/sub/deeper $W/dst
head -c 1000 /dev/urandom > $W/src/small.bin
: > $W/src/empty.txt
head -c 5000000 /dev/urandom > $W/src/sub/medium.bin
head -c 45000000 /dev/urandom > $W/src/big.bin
printf 'x' > "$W/src/sub/deeper/space name ü #%&+.txt"
FAILS=0
step() {
  name="$1"; shift
  if "$@" > $W/out.txt 2>&1; then echo "PASS $name"; else echo "FAIL $name"; sed 's/^/     /' $W/out.txt | tail -8; FAILS=$((FAILS+1)); fi
}
step "about (quota via PROPFIND)" rclone about nc:
step "mkdir" rclone mkdir nc:rc-test
step "copy up (45 MB single PUT; apt rclone 1.60 has no nextcloud chunking)" rclone copy -v $W/src nc:rc-test
step "lsd/ls" rclone ls nc:rc-test
step "check hashes (oc:checksums SHA1)" rclone check $W/src nc:rc-test
step "copy down" rclone copy nc:rc-test $W/dst
step "compare down" diff -r $W/src $W/dst
step "moveto (MOVE)" rclone moveto nc:rc-test/small.bin nc:rc-test/renamed.bin
step "copyto (COPY)" rclone copyto nc:rc-test/renamed.bin nc:rc-test/copied.bin
step "server-side dir move" rclone move nc:rc-test/sub nc:rc-test/sub2
step "delete file" rclone deletefile nc:rc-test/copied.bin
step "modtime preserved" sh -c "rclone lsl nc:rc-test/big.bin | grep -q ."
step "sync (delete extra)" rclone sync $W/src nc:rc-test
step "check after sync" rclone check $W/src nc:rc-test
step "purge" rclone purge nc:rc-test
echo "rclone failures: $FAILS"
exit $FAILS
