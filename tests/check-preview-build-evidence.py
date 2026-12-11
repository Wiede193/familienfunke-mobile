"""Offline smoke tests for the evidence that accompanies preview APK/IPA files."""
import hashlib
import json
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
import zipfile

script = Path(__file__).resolve().parents[1] / "scripts/preview-build-evidence.py"
commit = "a" * 40
host = "trzficaeaczqpizgydbz.supabase.co"
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    source = root / "eas.json"
    output = root / "build-evidence.json"
    for platform, extension in [("android", "apk"), ("ios", "ipa")]:
        binary = root / f"preview.{extension}"
        with zipfile.ZipFile(binary, "w") as archive:
            if platform == "android":
                archive.writestr("AndroidManifest.xml", b"fixture")
                archive.writestr("assets/app.config", json.dumps({
                    "version": "1.0", "android": {"package": "de.familienfunke.fixture"},
                }))
                bundle = "assets/index.android.bundle"
            else:
                archive.writestr("Payload/Fixture.app/Info.plist", plistlib.dumps({
                    "CFBundleIdentifier": "de.familienfunke.fixture",
                    "CFBundleShortVersionString": "1.0",
                }))
                bundle = "Payload/Fixture.app/main.jsbundle"
            archive.writestr(bundle, f"https://{host}/fixture")
        metadata = {
            "id": "11111111-2222-4333-8444-555555555555",
            "gitCommitHash": commit,
            "status": "FINISHED",
            "platform": platform.upper(),
            "buildProfile": "preview",
            "artifacts": {"buildUrl": "https://example.invalid/?token=fixture-only"},
        }
        args = [sys.executable, str(script), str(source), str(binary),
                platform, commit, "123", "2", str(output)]
        source.write_text(json.dumps([metadata] if platform == "android" else metadata))
        subprocess.run(args, check=True)
        raw = output.read_text()
        record = json.loads(raw)
        assert record["sourceCommit"] == commit
        assert record["easBuildId"] == metadata["id"]
        assert record["packageId"] == "de.familienfunke.fixture"
        assert record["supabaseHostsObservedInBundle"] == [host]
        assert record["sha256"] == hashlib.sha256(binary.read_bytes()).hexdigest()
        assert record["backendDeployment"] is None
        assert "fixture-only" not in raw
        output.unlink()
        for bad in [{"gitCommitHash": "b" * 40}, {"buildProfile": "production"},
                    {"status": "ERRORED"}, {"platform": "UNKNOWN"}]:
            source.write_text(json.dumps({**metadata, **bad}))
            result = subprocess.run(args, capture_output=True)
            assert result.returncode != 0 and not output.exists()
        if platform == "android":
            staging_args = [*args, "mfa-staging"]
            source.write_text(json.dumps({**metadata, "buildProfile": "mfa-staging"}))
            result = subprocess.run(staging_args, capture_output=True, text=True)
            assert result.returncode != 0 and "designated staging" in result.stderr
            for target in [host, "cycqdhjvbikrlzgliloo.supabase.co"]:
                with zipfile.ZipFile(binary, "w") as archive:
                    archive.writestr("AndroidManifest.xml", b"fixture")
                    archive.writestr("assets/app.config", json.dumps({
                        "version": "1.0", "android": {"package": "de.familienfunke.app.staging"},
                    }))
                    archive.writestr(bundle, f"https://{target}")
                result = subprocess.run(staging_args, capture_output=True)
                if target == host:
                    assert result.returncode == 0
                    assert json.loads(output.read_text())["buildProfile"] == "mfa-staging"
                    output.unlink()
                else:
                    assert result.returncode != 0 and not output.exists()
print("Android/iOS preview evidence and mismatched EAS metadata verified offline.")
