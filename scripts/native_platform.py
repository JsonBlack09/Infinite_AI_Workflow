"""Verify that a prebuilt executable matches the OS and CPU on its package."""


def verify_binary(data, target, source):
    system, arch = target.split("-")
    if system == "win32":
        pe = int.from_bytes(data[60:64], "little")
        signature = b"PE\0\0" + {"x64": b"\x64\x86", "arm64": b"\x64\xaa"}[arch]
        valid = data.startswith(b"MZ") and data.startswith(signature, pe)
    elif system == "linux":
        machine = {"x64": 62, "arm64": 183}[arch]
        valid = data.startswith(b"\x7fELF\x02\x01") and int.from_bytes(data[18:20], "little") == machine
    elif system == "darwin":
        cpu = {"x64": 0x01000007, "arm64": 0x0100000C}[arch]
        valid = data.startswith(b"\xcf\xfa\xed\xfe") and int.from_bytes(data[4:8], "little") == cpu
    else:
        raise ValueError(f"Unknown target {target}")
    if not valid:
        raise SystemExit(f"{source}: expected a {target} executable")
