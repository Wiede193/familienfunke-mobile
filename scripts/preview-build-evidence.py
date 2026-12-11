"""Record an EAS installable binary without persisting download links or credentials."""
import hashlib
import json
from pathlib import Path
import re
import sys
import zipfile

metadata, binary, platform, checkout, run, attempt, destination, *profile_args = sys.argv[1:]
profile = profile_args[0] if profile_args else "preview"
if profile not in ("preview", "mfa-staging") or (profile == "mfa-staging" and platform != "android"):
    sys.exit("Unsupported preview platform/profile")
build = json.loads(Path(metadata).read_text())
if isinstance(build, list) and len(build) == 1:
    build = build[0]
if not isinstance(build, dict):
    sys.exit("Expected exactly one EAS build")
commit = build.get("gitCommitHash") or ""
build_id = build.get("id") or ""
if (build.get("status") != "FINISHED" or build.get("platform") != platform.upper()
        or build.get("buildProfile") != profile
        or not re.fullmatch(r"[a-f0-9]{40}", commit) or commit != checkout
        or not re.fullmatch(r"[a-f0-9-]{36}", build_id)):
    sys.exit("EAS build metadata does not match the preview checkout")

binary = Path(binary)
with zipfile.ZipFile(binary) as archive:
    names = archive.namelist()
    if platform == "android":
        if "AndroidManifest.xml" not in names:
            sys.exit("Missing APK manifest")
        config = json.loads(archive.read("assets/app.config"))
        package = config["android"]["package"]
        version = config["version"]
        bundles = ["assets/index.android.bundle"]
    else:
        import plistlib
        plists = [name for name in names if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", name)]
        if len(plists) != 1:
            sys.exit("Expected one main IPA application")
        plist = plistlib.loads(archive.read(plists[0]))
        package = plist["CFBundleIdentifier"]
        version = plist["CFBundleShortVersionString"]
        prefix = plists[0].removesuffix("Info.plist")
        bundles = [name for name in names if name.startswith(prefix)
                   and name.endswith((".jsbundle", ".hbc"))]
    hosts = sorted({match.decode() for name in bundles for match in
                    re.findall(rb"https://([a-z]{20}\.supabase\.co)", archive.read(name))})

if profile == "mfa-staging" and (
    package != "de.familienfunke.app.staging"
    or hosts != ["trzficaeaczqpizgydbz.supabase.co"]
):
    sys.exit("Android binary does not match the designated staging configuration")

with binary.open("rb") as stream:
    digest = hashlib.file_digest(stream, "sha256").hexdigest()
Path(destination).write_text(json.dumps({
    "easBuildId": build_id, "sourceCommit": commit, "buildProfile": profile,
    "platform": platform, "packageId": package, "appVersion": version,
    "githubRunId": run, "githubRunAttempt": attempt,
    "file": binary.name, "bytes": binary.stat().st_size, "sha256": digest,
    "supabaseHostsObservedInBundle": hosts, "backendDeployment": None
}, indent=2) + "\n")
