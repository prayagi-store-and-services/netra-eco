#!/usr/bin/env python3
"""Read the Android manifest out of a release APK and report only what it proves.

This is a manifest reader, not a malware scanner. It reports the package id, version,
minSdk, the debuggable and backup flags, the exported component count and the permissions
the app declares. It never claims a file is safe: malwareScan is always "not scanned".

Usage: apk-analyze.py <file.apk>
"""
import hashlib
import json
import sys
import zipfile

ANDROID_NS = "http://schemas.android.com/apk/res/android"
TYPE_STRING = 0x03
TYPE_INT_DEC = 0x10
TYPE_INT_HEX = 0x11
TYPE_INT_BOOLEAN = 0x12
TYPE_REFERENCE = 0x01


def read_string_pool(data, start):
    header_size = int.from_bytes(data[start + 2:start + 4], "little")
    count = int.from_bytes(data[start + 8:start + 12], "little")
    flags = int.from_bytes(data[start + 16:start + 20], "little")
    strings_start = int.from_bytes(data[start + 20:start + 24], "little")
    utf8 = bool(flags & 0x100)
    base = start + strings_start
    strings = []
    for i in range(count):
        off = int.from_bytes(data[start + header_size + i * 4:start + header_size + i * 4 + 4], "little")
        pos = base + off
        if utf8:
            n = data[pos]
            pos += 2 if n & 0x80 else 1
            n = data[pos]
            if n & 0x80:
                n = ((n & 0x7F) << 8) | data[pos + 1]
                pos += 2
            else:
                pos += 1
            strings.append(data[pos:pos + n].decode("utf-8", "replace"))
        else:
            n = int.from_bytes(data[pos:pos + 2], "little")
            pos += 2
            if n & 0x8000:
                n = ((n & 0x7FFF) << 16) | int.from_bytes(data[pos:pos + 2], "little")
                pos += 2
            strings.append(data[pos:pos + n * 2].decode("utf-16-le", "replace"))
    return strings


def parse_manifest(data):
    strings = []
    elements = []
    pos = 8
    while pos + 8 <= len(data):
        ctype = int.from_bytes(data[pos:pos + 2], "little")
        chunk_size = int.from_bytes(data[pos + 4:pos + 8], "little")
        if chunk_size <= 0:
            break
        if ctype == 0x0001:
            strings = read_string_pool(data, pos)
        elif ctype == 0x0102:
            name_idx = int.from_bytes(data[pos + 20:pos + 24], "little")
            attr_start = int.from_bytes(data[pos + 24:pos + 26], "little")
            attr_size = int.from_bytes(data[pos + 26:pos + 28], "little")
            attr_count = int.from_bytes(data[pos + 28:pos + 30], "little")
            attrs = {}
            abase = pos + 16 + attr_start
            for i in range(attr_count):
                a = abase + i * attr_size
                ns_idx = int.from_bytes(data[a:a + 4], "little")
                name = int.from_bytes(data[a + 4:a + 8], "little")
                raw = int.from_bytes(data[a + 8:a + 12], "little")
                vtype = data[a + 15]
                vdata = int.from_bytes(data[a + 16:a + 20], "little")
                key = strings[name] if name < len(strings) else str(name)
                ns = strings[ns_idx] if 0 < ns_idx < len(strings) else ""
                if vtype == TYPE_STRING and vdata < len(strings):
                    value = strings[vdata]
                elif vtype == TYPE_INT_BOOLEAN:
                    value = bool(vdata)
                elif vtype in (TYPE_INT_DEC, TYPE_INT_HEX):
                    value = vdata
                elif vtype == TYPE_REFERENCE:
                    value = "@ref/0x%x" % vdata
                else:
                    value = strings[raw] if 0 < raw < len(strings) else None
                attrs[(ns, key)] = value
            elements.append((strings[name_idx] if name_idx < len(strings) else "", attrs))
        pos += chunk_size
    return elements


def analyse(path):
    raw = open(path, "rb").read()
    with zipfile.ZipFile(path) as z:
        manifest = z.read("AndroidManifest.xml")
    elements = parse_manifest(manifest)
    permissions, features = [], []
    package = version_name = version_code = min_sdk = target_sdk = None
    debuggable = allow_backup = None
    exported = 0
    for name, attrs in elements:
        if name == "manifest":
            package = attrs.get(("", "package"))
            version_name = attrs.get((ANDROID_NS, "versionName"))
            version_code = attrs.get((ANDROID_NS, "versionCode"))
        elif name == "uses-sdk":
            min_sdk = attrs.get((ANDROID_NS, "minSdkVersion"))
            target_sdk = attrs.get((ANDROID_NS, "targetSdkVersion"))
        elif name in ("uses-permission", "uses-permission-sdk-23"):
            value = attrs.get((ANDROID_NS, "name"))
            if value:
                permissions.append(str(value))
        elif name == "uses-feature":
            value = attrs.get((ANDROID_NS, "name"))
            if value:
                features.append(str(value))
        elif name == "application":
            debuggable = attrs.get((ANDROID_NS, "debuggable"))
            allow_backup = attrs.get((ANDROID_NS, "allowBackup"))
        elif name in ("activity", "service", "receiver", "provider"):
            if attrs.get((ANDROID_NS, "exported")) is True:
                exported += 1
    return {
        "file": path.split("/")[-1],
        "sha256": hashlib.sha256(raw).hexdigest(),
        "size": len(raw),
        "package": package,
        "versionName": version_name,
        "versionCode": version_code,
        "minSdk": min_sdk,
        "targetSdk": target_sdk,
        # Android's default when android:debuggable is absent is false, so a missing
        # attribute is reported as False rather than null; the site schema needs a boolean.
        "debuggable": bool(debuggable) if debuggable is not None else False,
        "allowBackup": bool(allow_backup) if allow_backup is not None else None,
        "exportedComponents": exported,
        "permissions": sorted(set(permissions)),
        "features": sorted(set(features)),
        "manifestParsed": True,
        "malwareScan": "not scanned",
    }


if __name__ == "__main__":
    print(json.dumps(analyse(sys.argv[1]), indent=2))
