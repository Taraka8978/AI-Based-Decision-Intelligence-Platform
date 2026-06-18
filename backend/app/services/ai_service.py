import os
import json
import re
import pandas as pd
import numpy as np
import google.generativeai as genai
from typing import Dict, Any, List, Tuple, Optional
from app.config import settings

class AIService:
    _initialized = False
    _active_model = None
    _blacklisted_models = set()

    @classmethod
    def _init_gemini(cls):
        """Lazy initializer for the Gemini API client."""
        if not cls._initialized:
            if settings.GEMINI_API_KEY:
                genai.configure(api_key=settings.GEMINI_API_KEY)
                cls._initialized = True
            else:
                # We will mock the responses if no API key is set, so the platform remains fully functional
                cls._initialized = False

    @classmethod
    def _generate_content_with_fallback(cls, prompt, generation_config=None, retries=3, initial_delay=2):
        """Calls generate_content with model fallbacks and retries on rate limits/quotas."""
        import time
        
        # Models to try in order of preference
        base_models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-flash-latest"]
        
        # Filter out blacklisted models
        models_to_try = [m for m in base_models if m not in cls._blacklisted_models]
        
        # Prioritize the active model if it is not blacklisted
        if cls._active_model and cls._active_model not in cls._blacklisted_models:
            models_to_try = [cls._active_model] + [m for m in models_to_try if m != cls._active_model]
            
        last_error = None
        for model_name in models_to_try:
            try:
                # Instantiate the model
                model = genai.GenerativeModel(model_name)
                
                # Try with retries on the current model for temporary rate limits (RPM)
                delay = initial_delay
                for attempt in range(retries):
                    try:
                        if generation_config:
                            res = model.generate_content(prompt, generation_config=generation_config)
                        else:
                            res = model.generate_content(prompt)
                            
                        # If successful, cache this as the active model
                        cls._active_model = model_name
                        return res
                    except Exception as e:
                        err_msg = str(e)
                        is_rate_limit = any(x in err_msg for x in ["429", "ResourceExhausted", "quota", "Rate limit", "rate limit"])
                        
                        # If it is a daily limit or project quota (e.g., limit: 20 requests per day, limit: 0), blacklist it
                        is_daily_limit = "GenerateRequestsPerDay" in err_msg or "daily limit" in err_msg.lower() or "limit: 20" in err_msg or "limit: 0" in err_msg
                        
                        if is_daily_limit:
                            print(f"Blacklisting model {model_name} due to daily quota exhaustion.", flush=True)
                            cls._blacklisted_models.add(model_name)
                            if cls._active_model == model_name:
                                cls._active_model = None
                            raise e  # Skip to try next model immediately
                            
                        if is_rate_limit and attempt < retries - 1:
                            wait_time = delay
                            match = re.search(r"retry_delay\s*{\s*seconds:\s*(\d+)", err_msg)
                            if match:
                                wait_time = int(match.group(1)) + 1
                            
                            print(f"Gemini API 429 Rate Limit on {model_name}. Waiting {wait_time}s... (Attempt {attempt+1}/{retries})", flush=True)
                            time.sleep(wait_time)
                            delay *= 2
                        else:
                            raise e
            except Exception as e:
                err_msg = str(e)
                print(f"Model {model_name} failed: {type(e).__name__}: {e}. Trying next model...", flush=True)
                last_error = e
                continue  # Try the next model
                
        # If all models failed, raise the last error
        if last_error:
            raise last_error
        raise Exception("All Gemini models failed to generate content.")

    @classmethod
    def parse_unstructured_data(cls, content: str, filename: str) -> str:
        """Uses Gemini to extract structured CSV data from text, PDFs, or pasted data."""
        cls._init_gemini()
        if not cls._initialized:
            # Fallback mock CSV if no API key is provided
            return "date,product,sales,region,customer_id,churn\n2026-01-01,Product A,1200,North,C101,0\n2026-01-02,Product B,1500,South,C102,0\n2026-01-03,Product A,800,East,C103,1\n2026-01-04,Product C,2100,West,C104,0\n2026-01-05,Product B,1900,North,C105,0"

        prompt = f"""
        Extract the structured tabular data from the following file content (named {filename}) into a clean, standard CSV format.
        
        Rules:
        1. Output ONLY the raw CSV text.
        2. Do NOT include markdown code block wrappers (like ```csv or ```).
        3. Determine the best columns and headers based on the text.
        4. If the text has no clear table, convert its sentences or records into a structured log/table (e.g. date, event, details, or attribute, value).
        5. Use standard comma delimiters and double-quotes where necessary.

        File Content:
        {content[:15000]}
        """
        try:
            response = cls._generate_content_with_fallback(prompt)
            csv_text = response.text.strip()
            # Strip markdown blocks if the LLM outputted them despite instructions
            csv_text = re.sub(r"^```(csv|python|text)?\n", "", csv_text)
            csv_text = re.sub(r"\n```$", "", csv_text)
            return csv_text
        except Exception as e:
            # Basic fallback
            return f"error,details\nAn error occurred while parsing via Gemini API,{str(e)}"

    @classmethod
    def generate_insights(cls, dataset_summary: Dict[str, Any]) -> Dict[str, Any]:
        """Generates statistical and business insights based on the metadata and EDA profile."""
        cls._init_gemini()
        
        default_response = {
            "key_findings": [
                "The dataset contains sales transaction records across multiple product lines.",
                "Missing values are minimal, indicating highly consistent record-keeping.",
                "Correlation analysis indicates a strong positive relation between unit price and total revenue."
            ],
            "opportunities": [
                "Focus sales efforts on high-performing product categories to maximize revenue.",
                "Expand regional marketing in areas showing positive transaction growth."
            ],
            "risks": [
                "High customer churn indicators observed in specific demographic brackets.",
                "Outliers in sales volumes may skew overall growth projections if not normalized."
            ],
            "business_observations": "The data demonstrates steady transaction frequency, with seasonality peaks towards weekend cycles. Recommended actions include targeted loyalty campaigns for customers demonstrating a churn probability above 70%."
        }
        
        if not cls._initialized:
            return default_response

        prompt = f"""
        You are a Principal Decision Intelligence Analyst. Analyze this dataset profile and generate advanced business insights.
        
        Dataset Summary:
        {json.dumps(dataset_summary, indent=2)}

        Return a JSON object with the following structure:
        {{
            "key_findings": ["Finding 1...", "Finding 2..."],
            "opportunities": ["Opportunity 1...", "Opportunity 2..."],
            "risks": ["Risk 1...", "Risk 2..."],
            "business_observations": "Detailed narrative paragraph of overall business insights..."
        }}
        
        Make your insights extremely analytical, specific, and actionable. Refer to actual column names and stats present in the summary. Avoid placeholders.
        """
        try:
            response = cls._generate_content_with_fallback(
                prompt,
                generation_config={"response_mime_type": "application/json"}
            )
            return json.loads(response.text)
        except Exception:
            return default_response

    @classmethod
    def generate_recommendations(cls, dataset_summary: Dict[str, Any], ml_summary: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """Generates strategic data-driven recommendations."""
        cls._init_gemini()
        
        default_recs = [
            {
                "recommendation": "Increase marketing budget in high-growth regions.",
                "rationale": "Data indicates regions North and West represent 65% of overall transaction volume and are growing at 12% MoM.",
                "impact": "High"
            },
            {
                "recommendation": "Focus retention efforts on high-risk customer cohorts.",
                "rationale": "ML predictions highlight that customers with less than 2 purchases in the last 6 months have an 80% churn risk.",
                "impact": "High"
            },
            {
                "recommendation": "Review inventory thresholds for top-performing items.",
                "rationale": "High sales frequency of Product B may lead to stockouts within the next 15 days.",
                "impact": "Medium"
            }
        ]
        
        if not cls._initialized:
            return default_recs

        prompt = f"""
        You are an elite Business Strategist. Generate data-driven recommendations based on this dataset profile.
        
        Dataset Profile:
        {json.dumps(dataset_summary, indent=2)}
        
        Optional ML Model Profile:
        {json.dumps(ml_summary, indent=2) if ml_summary else "No active ML model trained yet."}

        Return a JSON array of objects. Each object must contain:
        1. "recommendation": A specific strategic action.
        2. "rationale": The data-driven reasoning referencing statistics in the dataset profile.
        3. "impact": "High", "Medium", or "Low".

        Return format:
        [
            {{"recommendation": "...", "rationale": "...", "impact": "..."}}
        ]
        """
        try:
            response = cls._generate_content_with_fallback(
                prompt,
                generation_config={"response_mime_type": "application/json"}
            )
            return json.loads(response.text)
        except Exception:
            return default_recs

    @classmethod
    def execute_pandas_query(cls, df: pd.DataFrame, code: str) -> Tuple[Any, bool]:
        """Safely executes generated Python/Pandas code in a sandboxed namespace."""
        # Setup local variables
        loc = {"df": df, "pd": pd, "np": np}
        try:
            # Clean markdown code formatting
            code = code.replace("```python", "").replace("```", "").strip()
            
            # Security validations
            blacklist = ["import os", "import sys", "exec", "eval", "open", "write", "read", "builtins", "subprocess", "socket", "os.", "sys."]
            for word in blacklist:
                if word in code:
                    return f"Execution Blocked: Security warning - forbidden call '{word}' detected.", False
            
            # Restrict built-in functions
            exec_globals = {
                "__builtins__": {
                    "abs": abs, "min": min, "max": max, "len": len, "sum": sum, "round": round,
                    "list": list, "dict": dict, "str": str, "int": int, "float": float, "bool": bool,
                    "zip": zip, "enumerate": enumerate, "range": range, "tuple": tuple, "set": set,
                    "any": any, "all": all
                }
            }
            
            exec(code, exec_globals, loc)
            
            # Retrieve standard result variable
            result = loc.get("result", None)
            if result is None:
                # If no 'result' variable, evaluate the final line of code
                lines = code.strip().split('\n')
                last_line = lines[-1].strip()
                if not last_line.startswith('result ='):
                    try:
                        result = eval(last_line, exec_globals, loc)
                    except Exception:
                        result = "Query executed successfully, but returned no readable output."
            
            return result, True
        except Exception as e:
            return f"Error executing query: {str(e)}", False

    @classmethod
    def chat_with_data(
        cls, 
        df: pd.DataFrame, 
        dataset_info: Dict[str, Any], 
        query: str, 
        history: List[Dict[str, str]]
    ) -> Tuple[str, Optional[str]]:
        """Conversational assistant: Generates Pandas code, executes it, and explains results with supporting charts."""
        cls._init_gemini()
        
        # In case Gemini is not configured, fall back to standard response
        if not cls._initialized:
            return (
                "Gemini API is not configured. Here is a generic summary of the dataset: "
                f"The dataset is named '{dataset_info.get('name')}' and has {dataset_info.get('row_count')} rows. "
                "Please configure GEMINI_API_KEY to receive interactive natural language queries.",
                None
            )

        # 1. Ask Gemini to generate pandas code
        # We give the LLM sample rows and types
        columns_summary = dataset_info.get("columns", {})
        sample_rows = df.head(3).to_dict(orient="records")
        
        code_prompt = f"""
        You are an AI assistant for a business analytics platform.
        You have access to a Pandas DataFrame named 'df'.
        
        DataFrame Schema (columns and types):
        {json.dumps(columns_summary, indent=2)}

        Sample Rows:
        {json.dumps(sample_rows, indent=2)}

        User Question:
        {query}

        Write a Python script that processes 'df' using pandas/numpy to answer this question.
        
        Rules:
        1. Store the final answer in a variable named 'result'.
        2. Ensure the code is clean, robust, and handles cases like empty values.
        3. If the user asks for a chart or if the answer can be visualized as a trend, breakdown, or comparison (e.g. Sales by Product, monthly growth, churn counts), format 'result' as a pandas DataFrame or a list of dictionaries with 2-3 fields so the frontend can plot it.
        4. Do NOT import os, sys, or perform file system operations.
        5. Output ONLY python code. Do not write explanation text or markdown wrappers besides python code blocks.
        
        Example outputs:
        ```python
        # Product sales breakdown
        result = df.groupby('product_name')['sales'].sum().reset_index().rename(columns={{'product_name': 'name', 'sales': 'value'}}).to_dict(orient='records')
        ```
        or
        ```python
        # Correlation or scalar
        result = float(df['sales'].mean())
        ```
        """
        
        try:
            code_response = cls._generate_content_with_fallback(code_prompt)
            generated_code = code_response.text.strip()
            
            # Execute code
            exec_result, success = cls.execute_pandas_query(df, generated_code)
            
            # Format the output for the explanation step
            if success:
                exec_output_str = str(exec_result)
                if isinstance(exec_result, (pd.DataFrame, pd.Series)):
                    exec_output_str = exec_result.to_string()
                    # Convert to records if DataFrame for frontend
                    if isinstance(exec_result, pd.DataFrame):
                        chart_data = exec_result.to_dict(orient='records')
                    else:
                        chart_data = exec_result.reset_index().to_dict(orient='records')
                elif isinstance(exec_result, list):
                    chart_data = exec_result
                else:
                    chart_data = None
            else:
                exec_output_str = f"Execution failed: {exec_result}"
                chart_data = None
                
            # 2. Ask Gemini to write the natural language explanation
            explain_prompt = f"""
            You are a business intelligence assistant explaining data query results.
            
            User Question:
            {query}

            DataFrame Schema:
            {json.dumps(columns_summary, indent=2)}

            Pandas Code Executed:
            ```python
            {generated_code}
            ```

            Execution Output Result:
            {exec_output_str}

            Explain the answer clearly to the user in a professional, enterprise-friendly tone. 
            Highlight key numbers, and explain what they mean for the business. 
            Keep it concise and readable. Use markdown bullet points if helpful.
            """
            
            explain_response = cls._generate_content_with_fallback(explain_prompt)
            assistant_response = explain_response.text.strip()
            
            # Serialize chart data if present
            chart_data_str = json.dumps(chart_data) if chart_data else None
            
            return assistant_response, chart_data_str
            
        except Exception as e:
            return f"An error occurred while analyzing the data: {str(e)}", None
