"""Synthetic archives only; no real dump, decryption, extraction or network."""
import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from backup_integrity import build_manifest, verify_archive

REF = "trzficaeaczqpizgydbz"
OTHER = "cycqdhjvbikrlzgliloo"
DIRS = ["storage", "storage/familienfunke-photos", "storage/ff-market-photos"]

class BackupIntegrityTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for directory in DIRS:
            (self.root / directory).mkdir(exist_ok=True)
        for file in ("roles.sql", "schema.sql", "data.sql"):
            (self.root / file).write_bytes(b"synthetic sql fixture")
        (self.root / "manifest.txt").write_text(f"project={REF}\nutc=20261205T123000Z\nstorage_check=download_compare\nconsistency=non_atomic\n")
        self.photo = "storage/familienfunke-photos/synthetic.jpg"
        (self.root / self.photo).write_bytes(b"synthetic file")
        build_manifest(self.root)
        self.files = {p.relative_to(self.root).as_posix():p.read_bytes() for p in self.root.rglob("*") if p.is_file()}

    def archive(self, files=None, dirs=None, extra=None):
        output = io.BytesIO()
        with tarfile.open(fileobj=output, mode="w") as archive:
            for d in DIRS if dirs is None else dirs:
                info = tarfile.TarInfo(d)
                info.type = tarfile.DIRTYPE
                archive.addfile(info)
            for name, content in (self.files if files is None else files).items():
                info = tarfile.TarInfo(name)
                info.size = len(content)
                archive.addfile(info, io.BytesIO(content))
            if extra is not None:
                archive.addfile(extra)
        output.seek(0)
        return output

    def test_roundtrip(self):
        self.assertEqual(verify_archive(self.archive(), REF), 5)

    def test_wrong_project(self):
        with self.assertRaises(ValueError):
            verify_archive(self.archive(), OTHER)

    def test_tampered_photo(self):
        changed = dict(self.files)
        changed[self.photo] = b"changed content"
        with self.assertRaises(ValueError):
            verify_archive(self.archive(changed), REF)

    def test_missing_dump(self):
        changed = dict(self.files)
        del changed["data.sql"]
        with self.assertRaises(ValueError):
            verify_archive(self.archive(changed), REF)

    def test_missing_bucket(self):
        with self.assertRaises(ValueError):
            verify_archive(self.archive(dirs=DIRS[:-1]), REF)

    def test_old_archive_without_checksums(self):
        changed = dict(self.files)
        del changed["checksums.json"]
        with self.assertRaises(ValueError):
            verify_archive(self.archive(changed), REF)

    def test_path_traversal(self):
        changed = dict(self.files)
        changed["storage/familienfunke-photos/../../escape"] = b"fixture"
        with self.assertRaises(ValueError):
            verify_archive(self.archive(changed), REF)

    def test_unreadable_subtree(self):
        from unittest.mock import patch
        manifest = self.root / "checksums.json"
        manifest.unlink()
        import os
        scan = os.scandir
        def unreadable(path):
            if Path(path).name == "familienfunke-photos":
                raise PermissionError()
            return scan(path)
        with patch("os.scandir", unreadable), self.assertRaisesRegex(ValueError, "Incomplete backup scan"):
            build_manifest(self.root)
        self.assertFalse(manifest.exists())

    def test_duplicate_member(self):
        with self.assertRaises(ValueError):
            verify_archive(self.archive(extra=tarfile.TarInfo("roles.sql")), REF)

    def test_symlink_member(self):
        extra = tarfile.TarInfo("storage/familienfunke-photos/link")
        extra.type = tarfile.SYMTYPE
        extra.linkname = "/outside"
        with self.assertRaises(ValueError):
            verify_archive(self.archive(extra=extra), REF)

    def test_manifest_duplicate_key(self):
        changed = dict(self.files)
        changed["checksums.json"] = b'{"version":1,"version":1,"files":{}}'
        with self.assertRaises(ValueError):
            verify_archive(self.archive(changed), REF)

if __name__ == "__main__":
    unittest.main()
