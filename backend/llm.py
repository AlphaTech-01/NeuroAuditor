import os
from openai import OpenAI
from dotenv import load_dotenv
import json

load_dotenv()

class ArchitectureReasoner:
    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY")
        self.client = OpenAI(api_key=self.api_key) if self.api_key else None

    def analyze_architecture(self, structure: dict):
        """Analyzes the code structure using an LLM."""
        if not self.client:
            return {"error": "API key not configured. Please set OPENAI_API_KEY in .env"}

        # Prepare a condensed version of the structure for the LLM
        # We don't want to send thousands of nodes if the project is huge
        # For now, let's keep it simple
        prompt = f"""
        Analyze the following codebase structure (including dependency graph and static metrics) and provide deep architectural insights.
        
        CODE STRUCTURE (JSON):
        {json.dumps(structure, indent=2)}
        
        TASK:
        1. Identify the primary architectural patterns (e.g., MVC, Layered, Hexagonal).
        2. Detect "architectural drift" (where the implementation breaks the intended pattern).
        3. Identify "God Objects" based on the "metrics" field (e.g., high method count or excessive imports).
        4. Detect "Circular Dependencies" or "Tight Coupling" between components.
        5. Suggest 3 refactorings ranked by architectural impact (High/Medium/Low).
        
        OUTPUT FORMAT:
        Return ONLY valid JSON with the following keys:
        - "patterns": list of identified patterns
        - "violations": list of violations with descriptions
        - "god_objects": list of files/classes with over-responsibility (cite the specific metrics)
        - "suggestions": list of refactors with "reason" and "impact" (High/Medium/Low)
        """

        try:
            response = self.client.chat.completions.create(
                model="gpt-4o",
                messages=[
                    {{"role": "system", "content": "You are a senior software architect who reasons about code structure, not just lines of code."}},
                    {{"role": "user", "content": prompt}}
                ],
                response_format={{ "type": "json_object" }}
            )
            return json.loads(response.choices[0].message.content)
        except Exception as e:
            return {{"error": str(e)}}
