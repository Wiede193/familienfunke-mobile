#!/usr/bin/env python3
"""Offline backup manifest and streaming verifier. Never extract or print member paths."""
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import sys
import tarfile

PROJECTS = {"trzficaeaczqpizgydbz", "cycqdhjvbikrlzgliloo"}
REQUIRED = {"roles.sql", "schema.sql", "data.sql", "manifest.txt"}
BUCKETS = {"storage/familienfunke-photos", "storage/ff-market-photos"}
ROOT_DIRS = {"storage", *BUCKETS}
CHECKSUMS = "checksums.json"
MAX_MANIFEST = 16 * 1024 * 1024
CHUNK = 1024 * 1024

def require(condition):
    if not condition:
        raise ValueError("Invalid archive or manifest")

def allowed(name, directory=False):
    require(isinstance(name, str) and name and not name.startswith("/") and "\\" not in name)
    require(not any(ord(c) < 32 or ord(c) == 127 for c in name))
    require(all(p not in ("", ".", "..") for p in name.split("/")))
    if directory:
        require(name in ROOT_DIRS or any(name.startswith(b + "/") for b in BUCKETS))
    else:
        require(name in REQUIRED or name == CHECKSUMS or any(name.startswith(b + "/") for b in BUCKETS))

def digest(stream, limit=None):
    h = hashlib.sha256()
    size = 0
    while True:
        chunk = stream.read(CHUNK)
        if not chunk:
            break
        size += len(chunk)
        if limit is not None:
            require(size <= limit)
        h.update(chunk)
    return {"size": size, "sha256": h.hexdigest()}

def build_manifest(root):
    root = Path(root)
    require(root.is_dir() and not root.is_symlink())
    entries = {}
    dirs = set()
    # os.walk otherwise silently skips unreadable subtrees.
    def abort_scan(_error):
        raise ValueError("Incomplete backup scan") from None
    for parent, directories, names in os.walk(root, followlinks=False, onerror=abort_scan):
        for d in directories:
            p = Path(parent) / d
            require(not p.is_symlink())
            name = p.relative_to(root).as_posix()
            allowed(name, True)
            dirs.add(name)
        for f in names:
            p = Path(parent) / f
            name = p.relative_to(root).as_posix()
            require(not p.is_symlink() and p.is_file() and name != CHECKSUMS)
            allowed(name)
            with p.open("rb") as stream:
                entries[name] = digest(stream)
    require(REQUIRED.issubset(entries) and ROOT_DIRS.issubset(dirs))
    require(all(entries[name]["size"] > 0 for name in REQUIRED))
    result = json.dumps({"version": 1, "files": entries}, sort_keys=True, separators=(",", ":")).encode("utf-8")
    require(len(result) <= MAX_MANIFEST)
    with (root / CHECKSUMS).open("xb") as stream:
        stream.write(result)

def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result)
        result[key] = value
    return result

def validate_manifest(raw):
    obj = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_object)
    require(isinstance(obj, dict) and set(obj) == {"version", "files"} and type(obj["version"]) is int and obj["version"] == 1)
    entries = obj["files"]
    require(isinstance(entries, dict) and REQUIRED.issubset(entries))
    for name, info in entries.items():
        allowed(name)
        require(name != CHECKSUMS and isinstance(info, dict) and set(info) == {"size", "sha256"})
        require(type(info["size"]) is int and info["size"] >= 0)
        require(isinstance(info["sha256"], str) and re.fullmatch(r"[a-f0-9]{64}", info["sha256"]))
    return entries

def verify_archive(stream, expected_project):
    require(expected_project in PROJECTS)
    actual = {}
    dirs = set()
    seen = set()
    expected = None
    metadata = None
    with tarfile.open(fileobj=stream, mode="r|") as archive:
        for member in archive:
            name = member.name
            require(name not in seen and (member.isdir() or member.isfile()))
            seen.add(name)
            allowed(name, member.isdir())
            if member.isdir():
                require(member.size == 0)
                dirs.add(name)
                continue
            require(not member.issparse() and member.size >= 0)
            item = archive.extractfile(member)
            require(item is not None)
            if name in (CHECKSUMS, "manifest.txt"):
                require(member.size <= MAX_MANIFEST)
                raw = item.read(member.size + 1)
                require(len(raw) == member.size)
                if name == CHECKSUMS:
                    expected = validate_manifest(raw)
                    continue
                metadata = raw.decode("utf-8")
                actual[name] = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            else:
                actual[name] = digest(item)
            require(actual[name]["size"] == member.size)
    require(expected is not None and actual == expected and ROOT_DIRS.issubset(dirs))
    require(all(actual[name]["size"] > 0 for name in REQUIRED))
    require(metadata is not None)
    pairs = [line.split("=", 1) for line in metadata.splitlines()]
    require(all(len(p) == 2 for p in pairs))
    fields = unique_object(pairs)
    require(fields.get("project") == expected_project)
    require(fields.get("storage_check") == "download_compare" and fields.get("consistency") == "non_atomic")
    require(re.fullmatch(r"\d{8}T\d{6}Z", fields.get("utc", "")))
    # Consume remaining input so age verifies the final encrypted stream rather
    # than being terminated early after the tar end marker.
    while stream.read(CHUNK):
        pass
    return len(actual)

def main():
    try:
        if len(sys.argv) == 3 and sys.argv[1] == "manifest":
            build_manifest(sys.argv[2])
        elif len(sys.argv) == 3 and sys.argv[1] == "verify-tar":
            verify_archive(sys.stdin.buffer, sys.argv[2])
        else:
            raise ValueError("Invalid arguments")
    except Exception:
        # Never disclose paths, SQL contents, object names or keys in diagnostics.
        print("Backup integrity verification failed.", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
