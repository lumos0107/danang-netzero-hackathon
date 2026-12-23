from pathlib import Path

from ecolisten_api.config import default_dir


def test_default_dir_finds_repo_folder_when_running_from_the_repo():
    assert default_dir("configs").name == "configs"
    assert (default_dir("configs") / "regions" / "da-nang.json").is_file()


def test_default_dir_does_not_crash_in_a_shallow_container_path():
    # In the image the package lives at /app/ecolisten_api: there is no repo root above it.
    assert default_dir("configs", start=Path("/app/ecolisten_api/config.py")) == Path("/srv/configs")
