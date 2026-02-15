import os
import subprocess
import shutil
from pathlib import Path
from urllib.parse import urlparse

class RepoManager:
    def __init__(self, base_dir: str = "cloned_repos"):
        self.base_dir = Path(base_dir)
        self.base_dir.mkdir(exist_ok=True)

    def _get_repo_name(self, url: str) -> str:
        path = urlparse(url).path
        name = path.split("/")[-1]
        if name.endswith(".git"):
            name = name[:-4]
        return name

    def clone_repo(self, url: str) -> str:
        """
        Clones a remote repository and returns the local path.
        Supports GitHub, GitLab, Bitbucket, etc.
        """
        repo_name = self._get_repo_name(url)
        target_path = self.base_dir / repo_name
        
        # If repo already exists, we might want to update it or re-clone
        if target_path.exists():
            shutil.rmtree(target_path)
        
        try:
            print(f"Cloning {url} into {target_path}...")
            result = subprocess.run(
                ["git", "clone", "--depth", "1", url, str(target_path)],
                capture_output=True,
                text=True,
                check=True
            )
            return str(target_path.absolute())
        except subprocess.CalledProcessError as e:
            raise Exception(f"Failed to clone repository: {e.stderr}")

    def cleanup(self, path: str):
        """Removes a cloned repository."""
        path_obj = Path(path)
        if path_obj.exists() and path_obj.is_relative_to(self.base_dir):
            shutil.rmtree(path_obj)

repo_manager = RepoManager()
