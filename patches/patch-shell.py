"""Patch only the Electron main process. Keep ASAR offsets and hashes valid."""
import hashlib
import json
from pathlib import Path
import struct
import sys


def replace_once(data, old, new):
    if data.count(old) != 1 or len(new) > len(old):
        raise ValueError(f"Unexpected upstream layout for {old[:48]!r}")
    return data.replace(old, new.ljust(len(old)))


def patch(root):
    binary = (root / "learnharness").read_bytes()
    marker = b"dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX"
    if binary.count(marker) != 1:
        raise ValueError("Unknown Electron fuse layout")
    fuse = binary.index(marker) + len(marker)
    if binary[fuse] != 1 or binary[fuse + 1] < 5 or binary[fuse + 2 + 4] != ord("0"):
        raise ValueError("Check upstream Electron ASAR validation settings")

    archive = root / "resources/app.asar"
    data = archive.read_bytes()
    _, size, _, length = struct.unpack_from("<4I", data)
    header = data[16:16 + length]
    entry = json.loads(header)["files"]["electron"]["files"]["main.cjs"]
    start = 8 + size + int(entry["offset"])
    end = start + entry["size"]
    original = data[start:end]
    # The desktop ID must match the exported launcher before app readiness.
    source = replace_once(original,
        next(line for line in original.splitlines() if line.startswith(b"// APP NAME ")),
        b'app.setDesktopName("io.github._0cwa.LearnHarness.desktop");\n')
    source = replace_once(source, b"if (!app.isPackaged) {", b"if (true) {")
    source = replace_once(source, b"dev build", b"Flatpak")
    menu = next(line for line in source.splitlines() if b'label: "Check for Updates' in line)
    source = replace_once(source, menu, b"")
    integrity = entry["integrity"]
    block = integrity["blockSize"]
    if integrity["algorithm"] != "SHA256" or len(original) > block:
        raise ValueError("Review upstream ASAR integrity format")
    old = hashlib.sha256(original).hexdigest().encode()
    if header.count(old) != 2:
        raise ValueError("Unexpected main process digest")
    header = header.replace(old, hashlib.sha256(source).hexdigest().encode())
    archive.write_bytes(data[:16] + header + data[16 + length:start] + source + data[end:])
    for name in ("app-update.yml", "dev-app-update.yml"):
        (root / "resources" / name).unlink(missing_ok=True)


if __name__ == "__main__":
    patch(Path(sys.argv[1]))
