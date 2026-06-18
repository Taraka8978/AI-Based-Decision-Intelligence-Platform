from pydantic import BaseModel, EmailStr
from typing import List, Dict, Any, Optional
from datetime import datetime

# Auth Schemas
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None

class UserResponse(BaseModel):
    id: int
    email: str
    full_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

# Dataset Schemas
class DatasetResponse(BaseModel):
    id: int
    name: str
    filename: str
    row_count: int
    col_count: int
    file_size: int
    columns: Dict[str, str]  # dict of col_name -> data_type
    created_at: datetime

    class Config:
        from_attributes = True

# Chat Schemas
class ChatMessageResponse(BaseModel):
    id: int
    sender: str
    message: str
    chart_data: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ChatSessionResponse(BaseModel):
    id: int
    dataset_id: int
    title: str
    created_at: datetime
    messages: Optional[List[ChatMessageResponse]] = []

    class Config:
        from_attributes = True

class ChatRequest(BaseModel):
    message: str
    session_id: Optional[int] = None

# ML Schemas
class PredictRequest(BaseModel):
    target_column: str
    features: List[str]
    model_type: str  # 'regression' or 'classification'
    algorithm: str   # 'linear', 'random_forest', 'xgboost'

class MLModelResponse(BaseModel):
    id: int
    name: str
    target_column: str
    features: List[str]
    model_type: str
    algorithm: str
    metrics: Dict[str, float]
    created_at: datetime

    class Config:
        from_attributes = True
