"""Run the six UI regressions on an isolated local production build."""
import argparse
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
CASES = ("browser", "plan_browser", "survey_browser", "siteplus_browser",
         "compact_browser", "delivery_browser")


def wait_for_demo(server, url):
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline and server.poll() is None:
        try:
            with urlopen(url + "/api/state", timeout=3) as res:
                if json.load(res).get("demo") is not True:
                    raise SystemExit("Expected a disposable demo. Check buildai.config.json.")
                return
        except OSError:
            time.sleep(0.25)
    raise SystemExit("Local server unavailable. Check server.log.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tests", nargs="*", help=", ".join(CASES))
    cases = parser.parse_args().tests or CASES
    if not set(cases) <= set(CASES):
        parser.error("Unknown test. Choose from " + ", ".join(CASES))
    if not (ROOT / ".next/BUILD_ID").is_file():
        parser.error("Run npm run build first.")
    if not Path("/usr/bin/chromium").is_file():
        parser.error("These tests require Chromium at /usr/bin/chromium.")

    out = Path(tempfile.mkdtemp(prefix="buildai-results-"))
    print("Logs and screenshots", out, flush=True)
    failures = []
    with tempfile.TemporaryDirectory(prefix="buildai-demo-") as temp:
        # Only expose the build and its assets. Next must not load an office's
        # .env files, API credentials, local data or external storage settings.
        work = Path(temp)
        for name in (".next", "public", "fonts", "node_modules", "next.config.mjs", "package.json"):
            (work / name).symlink_to(ROOT / name)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        url = f"http://127.0.0.1:{port}"
        env = dict(PATH=os.environ["PATH"], HOME=temp, LANG="C.UTF-8", TZ="Asia/Kolkata")
        with (out / "server.log").open("w") as log:
            server = subprocess.Popen(
                ["node_modules/.bin/next", "start", "-H", "127.0.0.1", "-p", str(port)],
                cwd=work, stdout=log, stderr=subprocess.STDOUT,
                env=dict(env, BUILDAI_DEMO="1", BUILDAI_DATA=str(work / "data"),
                         NEXT_TELEMETRY_DISABLED="1"),
            )
            try:
                wait_for_demo(server, url)
                for name in cases:
                    dest = out / name
                    dest.mkdir(exist_ok=True)
                    print("Running", name, flush=True)
                    with (dest / "test.log").open("w") as report:
                        result = subprocess.run(
                            [sys.executable, "-u", f"tests/{name}.py"],
                            cwd=ROOT, stdout=report, stderr=subprocess.STDOUT,
                            env=dict(env, URL=url, BUILD_ARTIFACTS=str(dest)),
                        )
                    if result.returncode:
                        failures.append(name)
                        print("FAIL", name, dest / "test.log", flush=True)
                    else:
                        print("PASS", name, flush=True)
            finally:
                server.terminate()
                try:
                    server.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait()
    print(f"{len(cases) - len(failures)}/{len(cases)} passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
