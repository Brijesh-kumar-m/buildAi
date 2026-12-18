"""Install the optional local renderer on Linux x86-64. Requires Python 3.10+."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import os
from pathlib import Path
import platform
import time
import urllib.request
import zipfile

ROOT = Path(os.environ.get("BUILDAI_RENDER_DIR", ".render")).resolve()
URL = "https://huggingface.co/Lykon/DreamShaper/resolve/228d79cb20811466f5c5710aa91f05dabd0b8a14/DreamShaper8_LCM.safetensors"
MODEL_SHA = "a4f3e1526c5dc4fcbe342f5c410d83ae202c7a415fcefcbb92e0f93fcd0a87c3"
BIN_URL = "https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1248-c48ce01/sd-master-c48ce01-bin-Linux-Ubuntu-24.04-x86_64.zip"
BIN_SHA = "2f084605235aab18d62df206c6edeaa113d7c3029f6643cf6594dae3ec113fc8"

def check(path, expected):
    sha = hashlib.sha256()
    with path.open("rb") as f:
        while block := f.read(2**20):
            sha.update(block)
    if sha.hexdigest() != expected:
        raise RuntimeError("Checksum mismatch: " + path.name)

def download(url, path, size, sha):
    if path.exists():
        check(path, sha)
        return
    chunk = 16 * 1024 * 1024
    partial = path.with_suffix(".part")
    with partial.open("wb") as f:
        f.truncate(size)
        def fetch(start):
            end = min(start+chunk, size)-1
            for attempt in range(5):
                try:
                    req = urllib.request.Request(url, headers={"Range":f"bytes={start}-{end}"})
                    with urllib.request.urlopen(req, timeout=85) as resp:
                        if resp.headers.get("Content-Range") != f"bytes {start}-{end}/{size}":
                            raise ValueError("Unexpected download range")
                        data = resp.read(end-start+2)
                        if len(data) != end-start+1 or os.pwrite(f.fileno(), data, start) != len(data):
                            raise IOError("Missing bytes")
                        return
                except Exception as e:
                    print(start, type(e).__name__, str(e)[:80], flush=True)
                    if attempt == 4:
                        raise
                    time.sleep(2+attempt)
        with ThreadPoolExecutor(6) as pool:
            for i, _ in enumerate(pool.map(fetch, range(0, size, chunk))):
                if i%8 == 0:
                    print(path.name, str(round(min(size,(i+1)*chunk)*100/size))+"%", flush=True)
    check(partial, sha)
    partial.replace(path)

if __name__ == "__main__":
    if (platform.system(), platform.machine()) != ("Linux","x86_64"):
        raise SystemExit("This installer targets Linux x86-64 only")
    ROOT.mkdir(mode=0o700,parents=True,exist_ok=True)
    archive = ROOT/"sd.zip"
    if not archive.exists():
        with urllib.request.urlopen(BIN_URL,timeout=120) as source:
            archive.write_bytes(source.read(35376835))
    check(archive, BIN_SHA)
    with zipfile.ZipFile(archive) as bundle:
        bundle.extractall(ROOT/"bin")
    (ROOT/"bin"/"sd-cli").chmod(0o700)
    download(URL, ROOT/"dream.safetensors", 2133804992, MODEL_SHA)
    tiny = ROOT/"tae.safetensors"
    if not tiny.exists():
        with urllib.request.urlopen("https://huggingface.co/madebyollin/taesd/resolve/614f76814bbe30edbe2e627ace1c2234c81a2c0e/diffusion_pytorch_model.safetensors",timeout=90) as response:
            tiny.write_bytes(response.read(9793293))
    check(tiny,"db169d69145ec4ff064e49d99c95fa05d3eb04ee453de35824a6d0f325513549")
    print("Renderer installed. Restart BuildAI with BUILDAI_RENDER_DIR set to", ROOT)
