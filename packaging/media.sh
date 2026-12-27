#!/usr/bin/env bash
# Run on Linux. Cross builds use the POSIX MinGW-w64 toolchain.
set -euo pipefail
cd "$(dirname "$0")/.."
target=${1:-linux}
jobs=${JOBS:-4}
root=$PWD
sources="$root/build/media-src"
out="$root/build/media-$target"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
prefix="$work/prefix"
mkdir -p "$sources" "$out/licenses" "$prefix"
host=() ff=() cm=() suffix= cross=
case "$target" in
 linux) ;;
 win32)
  suffix=.exe
  cross=x86_64-w64-mingw32-
  host=(--host=x86_64-w64-mingw32)
  cm=(-DCMAKE_SYSTEM_NAME=Windows -DCMAKE_RC_COMPILER=x86_64-w64-mingw32-windres)
  ff=(--extra-ldflags=-static --target-os=mingw32 --arch=x86_64 --cross-prefix="$cross" --pkg-config=pkg-config)
  ;;
 *) exit 2;;
esac
export CC=${cross}gcc CXX=${cross}g++ AR=${cross}ar RANLIB=${cross}ranlib
export PKG_CONFIG_LIBDIR="$prefix/lib/pkgconfig"
export CFLAGS="-O2 -fPIC" CXXFLAGS="-O2 -fPIC"
for pkg in x264 x265 zlib lame ffmpeg libvpx; do
  group=${pkg:0:1}
  if [[ $pkg == libvpx ]]; then group=libv; fi
  file=$(awk -v p="$pkg" '$2 ~ "^"p"_" {print $2}' packaging/media.sha256)
  if [[ ! -f $sources/$file ]]; then
    curl -fsSL --retry 3 "https://deb.debian.org/debian/pool/main/$group/$pkg/$file" -o "$sources/$file"
  fi
done
(cd "$sources" && sha256sum --check "$root/packaging/media.sha256")
while read -r hash file; do
  dir="$work/${file%%_*}"
  mkdir "$dir"
  tar xf "$sources/$file" -C "$dir" --strip-components=1
done < packaging/media.sha256
cd "$work"
# The pinned Debian source omits win32/Makefile.gcc. Configure supports MinGW via CHOST.
(cd zlib && CHOST="${cross%-}" ./configure --static --prefix="$prefix" && make -j"$jobs" install)
(cd lame && ./configure "${host[@]}" --prefix="$prefix" --disable-shared --disable-frontend --disable-decoder --disable-gtktest --disable-nasm && make -j"$jobs" && make install)
(cd x264 && ./configure "${host[@]}" --prefix="$prefix" --enable-static --bit-depth=8 --cross-prefix="$cross" --disable-cli --disable-opencl --disable-avs --disable-lavf --disable-swscale && make -j"$jobs" && make install)
# The native FFmpeg VP8/VP9 decoders discard WebM BlockAdditional alpha.
vpx_target=x86_64-linux-gcc
if [[ $target == win32 ]]; then vpx_target=x86_64-win64-gcc; fi
(cd libvpx && CROSS="$cross" ./configure --prefix="$prefix" --target="$vpx_target" --as=nasm \
  --disable-examples --disable-tools --disable-docs --disable-unit-tests --enable-pic \
  --disable-vp8-encoder --disable-vp9-encoder && make -j"$jobs" && make install)
cp libvpx/LICENSE "$out/licenses/libvpx.txt"
cp libvpx/PATENTS "$out/licenses/libvpx-patents.txt"
# Build-system compatibility change for CMake 4. No codec source changes.
sed -i -E 's/(CMP0025|CMP0054) OLD/\1 NEW/g' x265/source/CMakeLists.txt
cmake -S x265/source -B x265-build "${cm[@]}" -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
  -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$prefix" -DENABLE_SHARED=OFF \
  -DENABLE_CLI=OFF -DENABLE_LIBNUMA=OFF -DENABLE_LIBVMAF=OFF -DENABLE_PIC=ON
cmake --build x265-build --parallel "$jobs" --target install
if [[ "$target" == win32 ]]; then
  # CMake records the shared GCC runtime in x265's private linker flags.
  # Let the MinGW driver choose the static runtime via -static-libgcc.
  sed -i -E '/^Libs.private:/s/-lgcc_s\b//g' "$prefix/lib/pkgconfig/x265.pc"
fi
cp x264/COPYING "$out/licenses/x264.txt"
cp x265/COPYING "$out/licenses/x265.txt"
cp lame/COPYING "$out/licenses/lame.txt"
cp lame/LICENSE "$out/licenses/lame-notice.txt"
cp zlib/LICENSE "$out/licenses/zlib.txt"
cd ffmpeg
cp COPYING.* LICENSE.md "$out/licenses/"
./configure "${ff[@]}" --pkg-config-flags=--static --extra-cflags="-I$prefix/include" \
  --extra-ldflags="-L$prefix/lib -static-libgcc -static-libstdc++" --extra-libs="-lstdc++ -lpthread -lm" \
  --disable-autodetect --disable-shared --enable-static --disable-debug --disable-doc \
  --disable-network --disable-ffplay --disable-ffprobe --disable-avdevice --disable-everything \
  --enable-gpl --enable-zlib --enable-libx264 --enable-libx265 --enable-libmp3lame --enable-libvpx \
  --enable-protocol=file,pipe --enable-demuxer=matroska,gif,rawvideo,image2,image2pipe,image_png_pipe,image_jpeg_pipe,image_webp_pipe,wav,mp3,flac,mov,ogg,aac \
  --enable-parser=h264,hevc,vp8,vp9,mpeg4video,gif,png,mjpeg,webp,aac,mpegaudio,flac,opus,vorbis \
  --enable-decoder=h264,hevc,vp8,vp9,libvpx_vp8,libvpx_vp9,mpeg4,prores,gif,qtrle,rawvideo,png,mjpeg,webp,mp3,mp3float,flac,vorbis,opus,aac,alac,pcm_* \
  --enable-encoder=libx264,libx265,libmp3lame,aac,pcm_s16le,png,pam \
  --enable-muxer=mp4,mp3,pcm_s16le,image2pipe --enable-filter=fps,setpts,aresample,scale,format,aformat,volume,apad,anull,null,trim,atrim,transpose,hflip,vflip \
  || { grep -E "undefined reference|cannot find|fatal error:|ERROR:" ffbuild/config.log | tail -55; exit 1; }
make -j"$jobs" "ffmpeg$suffix"
install -m755 "ffmpeg$suffix" "$out/ffmpeg$suffix"
cp "$root/packaging/media.sha256" "$out/licenses/"
if [[ "$target" == linux ]]; then
  ldd "$out/ffmpeg"
  "$out/ffmpeg" -hide_banner -encoders | grep -E 'libx26|mp3lame'
else
  imports=$(${cross}objdump -p "$out/ffmpeg.exe" | grep 'DLL Name')
  echo "$imports"
  if grep -Eiq 'lib(gcc|stdc[+][+]|winpthread).*\.dll' <<<"$imports"; then
    echo "FFmpeg still depends on the MinGW runtime" >&2
    exit 1
  fi
fi
