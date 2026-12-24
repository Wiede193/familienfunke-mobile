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
        def write_fixture(package, contents):
            with zipfile.ZipFile(binary, "w") as archive:
                if platform == "android":
                    archive.writestr("AndroidManifest.xml", b"fixture")
                    archive.writestr("assets/app.config", json.dumps({
                        "version": "1.0", "android": {"package": package},
                    }))
                    bundle = "assets/index.android.bundle"
                else:
                    archive.writestr("Payload/Fixture.app/Info.plist", plistlib.dumps({
                        "CFBundleIdentifier": package,
                        "CFBundleShortVersionString": "1.0",
                    }))
                    bundle = "Payload/Fixture.app/main.jsbundle"
                archive.writestr(bundle, contents)
        write_fixture("de.familienfunke.fixture", f"https://{host}/fixture")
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
        staging_args = [*args, "mfa-staging"]
        source.write_text(json.dumps({**metadata, "buildProfile": "mfa-staging"}))
        result = subprocess.run(staging_args, capture_output=True, text=True)
        assert result.returncode != 0 and "designated staging" in result.stderr
        staging = f"https://{host}"
        other = "https://other123.supabase.co"
        for contents in ["", other, staging + " " + other, staging]:
            write_fixture("de.familienfunke.app.staging", contents)
            result = subprocess.run(staging_args, capture_output=True)
            if contents == staging:
                assert result.returncode == 0
                assert json.loads(output.read_text())["buildProfile"] == "mfa-staging"
                output.unlink()
            else:
                assert result.returncode != 0 and not output.exists()
print("Android/iOS preview evidence and mismatched EAS metadata verified offline.")
