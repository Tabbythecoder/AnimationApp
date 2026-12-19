// Type 1 AppImage bootstrap for Arch. Extract only the embedded application.
#define _GNU_SOURCE
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>
static int wait_for(pid_t pid) {
  int status;
  if (pid < 0 || waitpid(pid, &status, 0) < 0 || !WIFEXITED(status))
    return 1;
  return WEXITSTATUS(status);
}
int main(int argc, char **argv) {
  char file[PATH_MAX], tmp[] = "/tmp/motion-manga-XXXXXX";
  ssize_t len = readlink("/proc/self/exe", file, sizeof file - 1);
  if (len < 0 || !mkdtemp(tmp))
    return 1;
  file[len] = 0;
  pid_t pid = fork();
  if (!pid) {
    execl("/usr/bin/bsdtar", "bsdtar", "-xf", file, "-C", tmp, NULL);
    _exit(1);
  }
  int code = wait_for(pid);
  if (!code) {
    char run[PATH_MAX];
    snprintf(run, sizeof run, "%s/AppRun", tmp);
    pid = fork();
    if (!pid) {
      setenv("APPDIR", tmp, 1);
      setenv("APPIMAGE", file, 1);
      argv[0] = run;
      execv(run, argv);
      perror(run);
      _exit(1);
    }
    code = wait_for(pid);
  }
  pid = fork();
  if (!pid) {
    execl("/usr/bin/chmod", "chmod", "-R", "u+w", tmp, NULL);
    _exit(1);
  }
  wait_for(pid);
  pid = fork();
  if (!pid) {
    execl("/usr/bin/rm", "rm", "-rf", "--", tmp, NULL);
    _exit(1);
  }
  wait_for(pid);
  return code;
}
