"""Helpers for curtailment_analysis_en.ipynb.

1) load_script(): loads one of the project's analysis scripts in ../분석/ (Korean, digit-leading
   file names) with importlib, the same way the project scripts load each other. Only scripts whose
   work sits behind `if __name__ == "__main__":` are loaded, so nothing is run and no file is written.
   The scripts change global state when imported (sys.stdout.reconfigure, matplotlib Agg backend,
   Korean font); this helper undoes those changes. Run `%matplotlib inline` after loading the plot
   scripts so that Jupyter's figure display is registered again.
2) check(): prints a target-vs-notebook comparison and keeps it for the summary table at the end.
"""
import contextlib
import importlib.util
import os
import sys
import warnings

import matplotlib
import matplotlib.pyplot as plt
import pandas as pd

sys.dont_write_bytecode = True   # do not create __pycache__ files next to the project scripts

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ANALYSIS = os.path.join(ROOT, "분석")
_LOADED = {}
CHECKS = []


class _StdoutProxy:
    """Jupyter's stdout has no reconfigure(); the project scripts call it at import time."""

    def __init__(self, stream):
        self._stream = stream

    def reconfigure(self, *args, **kwargs):
        pass

    def __getattr__(self, name):
        return getattr(self._stream, name)


@contextlib.contextmanager
def _undo_import_side_effects():
    backend = matplotlib.get_backend()
    rc = {k: v for k, v in matplotlib.rcParams.items() if k != "backend"}
    out = sys.stdout
    if not hasattr(out, "reconfigure"):
        sys.stdout = _StdoutProxy(out)
    try:
        yield
    finally:
        sys.stdout = out
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            matplotlib.rcParams.update(rc)
        if matplotlib.get_backend() != backend:
            plt.switch_backend(backend)


def load_script(filename, alias):
    """Load ../분석/<filename> as a module (cached by alias)."""
    if alias not in _LOADED:
        spec = importlib.util.spec_from_file_location(alias, os.path.join(ANALYSIS, filename))
        mod = importlib.util.module_from_spec(spec)
        with _undo_import_side_effects():
            spec.loader.exec_module(mod)
        _LOADED[alias] = mod
    return _LOADED[alias]


def analysis_path(filename):
    return os.path.join(ANALYSIS, filename)


def check(item, value, target, decimals=1, unit=""):
    """Round the notebook value to the poster's precision and compare it with the target."""
    got = round(float(value), decimals)
    ok = got == round(float(target), decimals)
    status = "match" if ok else "MISMATCH"
    CHECKS.append(dict(item=item, target=f"{target:,.{decimals}f}{unit}", notebook=f"{got:,.{decimals}f}{unit}", status=status))
    print(f"[{status}] {item}: notebook {got:,.{decimals}f}{unit} | target {target:,.{decimals}f}{unit}")


def check_table():
    return pd.DataFrame(CHECKS)
