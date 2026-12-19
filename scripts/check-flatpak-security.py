"""Check the installed Flatpak metadata, including permissions from the base."""
from configparser import ConfigParser
import sys

metadata = ConfigParser(interpolation=None)
metadata.read_file(sys.stdin)
context = metadata["Context"]
allowed = {
    "shared": {"network", "ipc"},
    "sockets": {"wayland", "fallback-x11", "pulseaudio"},
    "devices": {"dri"},
    "persistent": {".local/bin", ".claude", ".gemini"},
}
for name in set(context) | set(allowed):
    values = set(filter(None, context.get(name, "").split(";")))
    if values != allowed.get(name, set()):
        sys.exit(f"Review Flatpak permission {name}: {values}")
for section in ("Session Bus Policy", "System Bus Policy"):
    if metadata.has_section(section) and metadata.items(section):
        sys.exit(f"Unexpected {section}")
