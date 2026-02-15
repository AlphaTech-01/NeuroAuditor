from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from analyzer import CodeAnalyzer
from llm import ArchitectureReasoner
from repo_manager import repo_manager
import os
import shutil
import tempfile
from pydantic import BaseModel

app = FastAPI()
reasoner = ArchitectureReasoner()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Explain-My-Codebase AI API"}

class AnalysisRequest(BaseModel):
    root_dir: str = ".."

def resolve_path(root_dir: str) -> str:
    if root_dir.startswith(("http://", "https://")):
        try:
            return repo_manager.clone_repo(root_dir)
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))
    
    # Normalize input: remove trailing slashes and normalize case for comparison
    root_dir_norm = root_dir.rstrip("/\\").lower()
    cwd = os.getcwd()
    print(f"[resolve_path] Input: '{root_dir}' | CWD: '{cwd}'")

    if os.path.isdir(root_dir):
        print(f"[resolve_path] Direct Match: {root_dir}")
        return root_dir

    # Case 1: Match parent directory name (Backend is in a subfolder like 'backend/')
    parent_path = os.path.abspath("..")
    if os.path.basename(parent_path).lower() == root_dir_norm:
        print(f"[resolve_path] Match Case 1 (Parent): ..")
        return ".."

    # Case 2: Match current directory name (Backend started in project root)
    if os.path.basename(cwd).lower() == root_dir_norm:
        print(f"[resolve_path] Match Case 2 (Current Dir): .")
        return "."

    # Case 3: Match a sibling directory
    sibling_path = os.path.join("..", root_dir)
    if os.path.isdir(sibling_path):
        print(f"[resolve_path] Match Case 3 (Sibling): {sibling_path}")
        return sibling_path
            
    print(f"[resolve_path] No match found. Returning as-is: {root_dir}")
    return root_dir

@app.post("/analyze")
async def analyze_codebase(request: AnalysisRequest = AnalysisRequest()):
    path = resolve_path(request.root_dir)
    print(f"[analyze] Target Path: {path}")
    
    if not os.path.isdir(path):
        raise HTTPException(status_code=400, detail=f"Directory not found: {path}")
    
    try:
        analyzer = CodeAnalyzer(path)
        analyzer.analyze()
        structure = analyzer.get_structure()
        
        # FINAL SAFETY: If 0 files found, try walking current directory as fallback
        if len(structure["nodes"]) == 0 and path != ".":
            print("[analyze] 0 files found in resolved path. Falling back to current directory walk...")
            fallback_analyzer = CodeAnalyzer(".")
            fallback_analyzer.analyze()
            fallback_structure = fallback_analyzer.get_structure()
            if len(fallback_structure["nodes"]) > 0:
                return fallback_structure

        return structure
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@app.post("/reason")
async def reason_about_codebase(request: AnalysisRequest = AnalysisRequest()):
    path = resolve_path(request.root_dir)
    if not os.path.isdir(path):
        raise HTTPException(status_code=400, detail=f"Directory not found: {path}")

    try:
        analyzer = CodeAnalyzer(path)
        analyzer.analyze()
        structure = analyzer.get_structure()
        return reasoner.analyze_architecture(structure)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reasoning failed: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
