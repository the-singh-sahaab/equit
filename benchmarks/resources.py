"""Measure only the dedicated benchmark process tree; psutil 7.2.2."""

import json
import os
from pathlib import Path
import subprocess
import time

import psutil


def measure(engine: str) -> dict:
    start = time.monotonic()
    process = subprocess.Popen(
        ["node", "benchmarks/run.mjs", "1", engine],
        env={**os.environ, "CASE": "short"},
        stdout=subprocess.PIPE,
        text=True,
    )
    root = psutil.Process(process.pid)
    peak = 0
    cpu: dict[int, float] = {}
    observations = 0
    while True:
        rss = 0
        try:
            for child in [root, *root.children(recursive=True)]:
                try:
                    times = child.cpu_times()
                    cpu[child.pid] = times.system + times.user
                    rss += child.memory_info().rss
                except (psutil.NoSuchProcess, psutil.AccessDenied):
                    continue
        except psutil.NoSuchProcess:
            break
        peak = max(peak, rss)
        observations += 1
        try:
            process.wait(timeout=0.25)
            break
        except subprocess.TimeoutExpired:
            continue
    output, _ = process.communicate()
    if process.returncode:
        raise RuntimeError(f"Benchmark failed for {engine}")
    return {
        "engine": engine,
        "log": output.split()[0],
        "wallSeconds": time.monotonic() - start,
        "cpuSecondsObserved": sum(cpu.values()),
        "peakSummedWorkingSetBytes": peak,
        "observations": observations,
    }


if __name__ == "__main__":
    results = []
    for candidate in ["piper", "quantized", "fp16"]:
        results.append(measure(candidate))
        print(results[-1])
        Path("benchmarks/resources.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
