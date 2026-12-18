"""Hatchling metadata hook: the repository's README.md is the package's long description (the PyPI page)."""

from pathlib import Path

from hatchling.metadata.plugin.interface import MetadataHookInterface


class ReadmeHook(MetadataHookInterface):
    def update(self, metadata: dict) -> None:
        # A checkout has the README one level up; an sdist carries its own copy (see pyproject.toml).
        # Docker builds see only server/ and get no long description.
        root = Path(self.root)
        for readme in (root / "README.md", root.parent / "README.md"):
            if readme.is_file():
                metadata["readme"] = {"content-type": "text/markdown", "text": readme.read_text(encoding="utf-8")}
                return
