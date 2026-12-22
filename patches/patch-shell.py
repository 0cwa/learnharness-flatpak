"""Patch only the Electron main process. Keep ASAR offsets and hashes valid."""
import hashlib
import json
from pathlib import Path
import re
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
    # A window that covers the screen looks fullscreen to tiling scripts such as
    # Karousel, which then float it. Upstream always opens at 1440x900. Fit the
    # smallest display instead, writing over the comment that follows the size.
    size = b"\t\twidth: 1440,\n\t\theight: 900,\n\t\ttitle: PRODUCT_NAME,\n"
    before, found, after = source.partition(size)
    comment = re.match(rb"(?:\t\t//.*\n)*", after)[0]
    if not found or not re.search(rb'const \{[^}]*\bscreen\b[^}]*\} = require\("electron"\)', before):
        raise ValueError("Review upstream window size")
    fit = b"Math.min(%d, ...screen.getAllDisplays().map(d => Math.floor(d.workArea.%s * 0.9)))"
    source = replace_once(source, size + comment,
        b"\t\twidth: " + fit % (1440, b"width") + b",\n\t\theight: " + fit % (900, b"height")
        + b",\n\t\ttitle: PRODUCT_NAME,\n")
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
