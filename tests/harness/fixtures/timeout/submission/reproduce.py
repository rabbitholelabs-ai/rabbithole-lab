# Never finishes, and starts a child that ignores SIGTERM and would outlive it. For demonstrating the wall-time limit.
import subprocess
import sys
import time

child = subprocess.Popen([sys.executable, "-c", "import signal, time; signal.signal(signal.SIGTERM, signal.SIG_IGN); time.sleep(600)"])
print(child.pid, flush=True)
time.sleep(600)
