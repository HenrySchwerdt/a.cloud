#!/bin/sh
URL="$1"; USER="$2"; PASS="$3"
HOST=$(echo "$URL" | sed 's#http://##; s#:.*##')
printf 'machine %s login %s password %s\n' "$HOST" "$USER" "$PASS" > /root/.netrc
chmod 600 /root/.netrc
cd /tmp && head -c 3000 /dev/urandom > up.bin && printf 'hello\n' > "sp ace.txt"
cadaver "$URL/remote.php/dav/files/$USER/" <<CMDS 2>&1
mkcol cad-test
cd cad-test
put up.bin
put "sp ace.txt"
ls
mkcol sub
mv up.bin sub/moved.bin
cp "sp ace.txt" copy.txt
propget copy.txt
get sub/moved.bin back.bin
delete copy.txt
ls
cd ..
rmcol cad-test
quit
CMDS
cmp up.bin back.bin && echo "ROUNDTRIP OK"
