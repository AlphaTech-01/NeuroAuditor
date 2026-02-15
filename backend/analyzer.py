import ast
import os
import subprocess
import json
from pathlib import Path
import networkx as nx
from typing import Dict, List, Set

class BaseAnalyzer:
    def __init__(self, root_dir: str):
        self.abs_root = Path(root_dir).resolve()
        # Force Windows drive letter to uppercase for consistency
        root_str = str(self.abs_root)
        if len(root_str) > 1 and root_str[1] == ":" and root_str[0].islower():
            root_str = root_str[0].upper() + root_str[1:]
        self.abs_root = Path(root_str)
        self.root_dir = str(self.abs_root)
        self.graph = nx.DiGraph()
        print(f"[{self.__class__.__name__}] Initialized for: {self.abs_root}")

    def get_structure(self):
        nodes = []
        for n, d in self.graph.nodes(data=True):
            node_data = {"id": n, "type": d.get("type", "unknown")}
            if "name" in d:
                node_data["name"] = d["name"]
            if "metrics" in d:
                node_data["metrics"] = d["metrics"]
            nodes.append(node_data)
            
        print(f"[{self.__class__.__name__}] Final Structure: {len(nodes)} nodes, {self.graph.number_of_edges()} links")
        return {
            "nodes": nodes,
            "links": [{"source": u.replace("\\", "/"), "target": v.replace("\\", "/"), "type": d["type"]} for u, v, d in self.graph.edges(data=True)]
        }

class PythonAnalyzer(BaseAnalyzer):
    def __init__(self, root_dir: str):
        super().__init__(root_dir)
        self.file_list = []

    def scan_project(self):
        print(f"[PythonAnalyzer] Starting Discovery in: {self.abs_root}")
        skip_dirs = {"venv", ".git", "node_modules", "vendor", "__pycache__", "dist", "build", "target"}
        
        try:
            # Use rglob for robust recursive discovery on Windows
            for full_path in self.abs_root.rglob("*.py"):
                # Skip bulky/boring dirs
                if any(s in str(full_path).lower() for s in skip_dirs):
                    continue
                    
                try:
                    rel = os.path.relpath(str(full_path), str(self.abs_root)).replace("\\", "/")
                    print(f"  + Registered Python: {rel}")
                    self.file_list.append(full_path)
                    self.graph.add_node(rel, type="file")
                except Exception as e:
                    print(f"  ! Skip {full_path.name}: {e}")
                    continue
        except Exception as ge:
            print(f"[PythonAnalyzer] CRITICAL_DISCOVERY_ERROR: {ge}")

        print(f"[PythonAnalyzer] Discovered {len(self.file_list)} Python nodes.")

    def analyze(self):
        for file_path in self.file_list:
            try:
                relative_path = os.path.relpath(str(file_path), str(self.abs_root)).replace("\\", "/")
                with open(file_path, "r", encoding="utf-8") as f:
                    tree = ast.parse(f.read())
                    self.graph.nodes[relative_path]["metrics"] = self._count_metrics(tree)
                    self._extract_imports(tree, relative_path)
                    self._extract_structural_metadata(tree, relative_path)
            except Exception as e:
                print(f"[PythonAnalyzer] Error analyzing {relative_path}: {e}")

    def _count_metrics(self, tree: ast.AST) -> dict:
        methods = 0
        imports = 0
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                methods += 1
            elif isinstance(node, (ast.Import, ast.ImportFrom)):
                imports += 1
        return {"methods": methods, "imports": imports}

    def _extract_structural_metadata(self, tree: ast.AST, current_file: str):
        for node in ast.walk(tree):
            if isinstance(node, ast.ClassDef):
                node_id = f"{current_file}::{node.name}"
                self.graph.add_node(node_id, type="class", name=node.name)
                self.graph.add_edge(current_file, node_id, type="contains")
            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                parent = self._get_parent_class(node, tree)
                node_id = f"{current_file}::{node.name}"
                if parent:
                    parent_id = f"{current_file}::{parent.name}"
                    node_id = f"{parent_id}.{node.name}"
                    self.graph.add_node(node_id, type="method", name=node.name)
                    self.graph.add_edge(parent_id, node_id, type="contains")
                else:
                    self.graph.add_node(node_id, type="function", name=node.name)
                    self.graph.add_edge(current_file, node_id, type="contains")

    def _get_parent_class(self, node, tree):
        for p in ast.walk(tree):
            if isinstance(p, ast.ClassDef):
                if node in p.body:
                    return p
        return None

    def _extract_imports(self, tree: ast.AST, current_file: str):
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    self._add_edge_if_internal(current_file, alias.name)
            elif isinstance(node, ast.ImportFrom):
                if node.module:
                    self._add_edge_if_internal(current_file, node.module)

    def _add_edge_if_internal(self, current_file: str, module_name: str):
        potential_path = module_name.replace(".", os.sep)
        full_potential_path = self.root_dir / potential_path
        target = None
        if (full_potential_path.with_suffix(".py")).exists():
            target = str(potential_path).replace("\\", "/") + ".py"
        elif (full_potential_path / "__init__.py").exists():
            target = str(potential_path).replace("\\", "/") + "/__init__.py"
            
        if target and target != current_file:
            if target not in self.graph:
                self.graph.add_node(target, type="file")
            self.graph.add_edge(current_file, target, type="import")

class JSAnalyzer(BaseAnalyzer):
    def analyze(self):
        script_path = Path(__file__).parent / "node_analyzer" / "parser.js"
        print(f"[JSAnalyzer] Spawning node parser on {self.root_dir}...")
        try:
            result = subprocess.run(
                ["node", str(script_path), str(self.root_dir)],
                capture_output=True, text=True, check=True
            )
            data = json.loads(result.stdout)
            for node in data.get("nodes", []):
                self.graph.add_node(node["id"], **{k: v for k, v in node.items() if k != "id"})
            for link in data.get("links", []):
                self.graph.add_edge(link["source"], link["target"], type=link["type"])
        except Exception as e:
            print(f"[JSAnalyzer] FAILED: {e}")

class PHPAnalyzer(BaseAnalyzer):
    def analyze(self):
        script_path = Path(__file__).parent / "php_analyzer" / "parser.php"
        print(f"[PHPAnalyzer] Spawning php parser on {self.root_dir}...")
        try:
            result = subprocess.run(
                ["php", str(script_path), str(self.root_dir)],
                capture_output=True, text=True, check=True
            )
            data = json.loads(result.stdout)
            for node in data.get("nodes", []):
                self.graph.add_node(node["id"], **{k: v for k, v in node.items() if k != "id"})
            for link in data.get("links", []):
                self.graph.add_edge(link["source"], link["target"], type=link["type"])
        except Exception as e:
            print(f"[PHPAnalyzer] FAILED: {e}")

class AssetAnalyzer(BaseAnalyzer):
    def analyze(self):
        extensions = {
            ".java": "java",
            ".png": "data", ".jpg": "data", ".svg": "markup", 
            ".css": "markup", ".json": "model", ".md": "markup",
            ".yaml": "config", ".yml": "config", ".html": "markup"
        }
        skip_dirs = {"venv", ".git", "node_modules", "vendor", "__pycache__", "dist", "build", "target"}
        print(f"[AssetAnalyzer] Indexing resources in {self.abs_root}...")
        
        try:
            for full_path in self.abs_root.rglob("*"):
                if not full_path.is_file():
                    continue
                if any(s in str(full_path).lower() for s in skip_dirs):
                    continue
                    
                ext = full_path.suffix.lower()
                if ext in extensions:
                    try:
                        rel = os.path.relpath(str(full_path), str(self.abs_root)).replace("\\", "/")
                        print(f"  + Registered Asset: {rel} ({extensions[ext]})")
                        self.graph.add_node(rel, type=extensions[ext], name=full_path.name)
                        size_kb = round(os.path.getsize(full_path) / 1024, 2)
                        self.graph.nodes[rel]["metrics"] = {"size_kb": size_kb}
                    except Exception:
                        continue
        except Exception as ge:
            print(f"[AssetAnalyzer] CRITICAL_INDEX_ERROR: {ge}")

class CodeAnalyzer:
    def __init__(self, root_dir: str):
        self.root_dir = root_dir
        self.py_analyzer = PythonAnalyzer(root_dir)
        self.js_analyzer = JSAnalyzer(root_dir)
        self.php_analyzer = PHPAnalyzer(root_dir)
        self.asset_analyzer = AssetAnalyzer(root_dir)

    def analyze(self):
        print(f"--- STARTING MULTI-LANGUAGE AUDIT: {self.root_dir} ---")
        # Specialized Code Analysis
        self.py_analyzer.scan_project()
        self.py_analyzer.analyze()
        self.js_analyzer.analyze()
        self.php_analyzer.analyze()
        
        # Universal Asset Discovery
        self.asset_analyzer.analyze()

    def get_structure(self):
        py_struct = self.py_analyzer.get_structure()
        js_struct = self.js_analyzer.get_structure()
        php_struct = self.php_analyzer.get_structure()
        asset_struct = self.asset_analyzer.get_structure()
        
        combined_nodes = (py_struct["nodes"] + js_struct["nodes"] + 
                         php_struct["nodes"] + asset_struct["nodes"])
        combined_links = (py_struct["links"] + js_struct["links"] + 
                         php_struct["links"] + asset_struct["links"])
        
        print(f"--- AUDIT COMPLETE: {len(combined_nodes)} nodes TOTAL ---")
        return {"nodes": combined_nodes, "links": combined_links}
