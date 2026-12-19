// Set only by the Electron main process and its render worker. Source CLI uses PATH.
let executable = "ffmpeg";
export function useMediaBinary(file) {
  executable = file;
}
export function ffmpeg() {
  return executable;
}
