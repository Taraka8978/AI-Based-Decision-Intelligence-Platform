import os
from dotenv import load_dotenv

# Load .env file if it exists
load_dotenv(override=True)

class Settings:
    PROJECT_NAME: str = "Decision Intelligence Platform"
    API_V1_STR: str = "/api"
    
    # Database configuration - fallbacks to SQLite locally
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./platform.db")
    
    # JWT security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "supersecretkeyforlocaldevchangeinproduction123!")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    
    # AI Engine
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    # Storage
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", "./storage/datasets")

settings = Settings()

# Ensure storage directory exists
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
