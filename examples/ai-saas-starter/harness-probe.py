"""Serial local CLI discovery. No model requests, plugins installed or tasks dispatched."""
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory

HARNESSES = {
    "codex": (["exec"], "--json"),
    "claude": ([], "--output-format"),
    "opencode": (["run"], "--format"),
    "gemini": ([], "--output-format"),
    "grok": ([], "--output-format"),
}


def probe(name, cwd):
    exe = shutil.which(name)
    if not exe:
        return {"cli": name, "status": "missing"}
    start = time.monotonic()
    try:
        # Fixed commands only. Do not retain diagnostic output or local paths.
        result = subprocess.run([exe, "--version"], cwd=cwd, stdin=subprocess.DEVNULL,
                                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=12)
        match = re.search(rb"\b[vV]?(\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?)", result.stdout)
        version = match[1].decode() if match and result.returncode == 0 else None
        version_ms = round((time.monotonic() - start) * 1000)
        subcommands, flag = HARNESSES[name]
        help_result = subprocess.run([exe, *subcommands, "--help"], cwd=cwd,
                                     stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                     stderr=subprocess.DEVNULL, timeout=12)
        return {"cli": name, "status": "identified" if version else "unconfirmed",
                "version": version, "exit": result.returncode,
                "versionMs": version_ms, "helpExit": help_result.returncode,
                "helpArgs": [*subcommands, "--help"], "outputFlag": flag,
                "flagAdvertised": flag.encode() in help_result.stdout.split()}
    except subprocess.TimeoutExpired:
        return {"cli": name, "status": "timeout"}
    except OSError:
        return {"cli": name, "status": "launch-error"}


if __name__ == "__main__":
    with TemporaryDirectory() as cwd:
        print(json.dumps({"scope": "version and help only", "platform": sys.platform,
                          "results": [probe(name, Path(cwd)) for name in HARNESSES]}, indent=2))
