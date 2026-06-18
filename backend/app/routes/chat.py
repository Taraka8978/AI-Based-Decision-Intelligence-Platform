import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas, auth
from app.services.data_service import DataService
from app.services.ai_service import AIService

router = APIRouter(prefix="/chat", tags=["Data Assistant Chat"])

# Schema for new chat session
class CreateSessionRequest(schemas.BaseModel):
    dataset_id: int
    title: Optional[str] = None

@router.post("/sessions", response_model=schemas.ChatSessionResponse, status_code=status.HTTP_201_CREATED)
def create_chat_session(
    payload: CreateSessionRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Creates a new conversational chat session linked to a dataset."""
    dataset = db.query(models.Dataset).filter(
        models.Dataset.id == payload.dataset_id,
        models.Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    session_title = payload.title or f"Chat on {dataset.name}"
    
    new_session = models.ChatSession(
        user_id=current_user.id,
        dataset_id=payload.dataset_id,
        title=session_title
    )
    
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    return new_session

@router.get("/sessions", response_model=List[schemas.ChatSessionResponse])
def list_chat_sessions(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Lists all chat sessions created by the user."""
    query = db.query(models.ChatSession).filter(models.ChatSession.user_id == current_user.id)
    if dataset_id is not None:
        query = query.filter(models.ChatSession.dataset_id == dataset_id)
        
    sessions = query.order_by(models.ChatSession.created_at.desc()).all()
    return sessions

@router.get("/sessions/{id}", response_model=schemas.ChatSessionResponse)
def get_chat_session(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Retrieves a specific chat session with its full message history."""
    session = db.query(models.ChatSession).filter(
        models.ChatSession.id == id,
        models.ChatSession.user_id == current_user.id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return session

@router.delete("/sessions/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chat_session(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Deletes a chat session and its message logs."""
    session = db.query(models.ChatSession).filter(
        models.ChatSession.id == id,
        models.ChatSession.user_id == current_user.id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found.")
        
    db.delete(session)
    db.commit()

@router.post("/sessions/{id}/messages", response_model=schemas.ChatMessageResponse, status_code=status.HTTP_201_CREATED)
def send_message(
    id: int,
    payload: schemas.ChatRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Sends a question to the conversational assistant, executes code on data, and logs the response."""
    session = db.query(models.ChatSession).filter(
        models.ChatSession.id == id,
        models.ChatSession.user_id == current_user.id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found.")
        
    dataset = db.query(models.Dataset).filter(models.Dataset.id == session.dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Underlying dataset not found.")

    # Load dataset
    try:
        df = DataService.load_dataset(dataset.file_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load dataset: {str(e)}")

    # 1. Save user query in DB
    user_msg = models.ChatMessage(
        session_id=session.id,
        sender="user",
        message=payload.message
    )
    db.add(user_msg)
    db.commit()

    # 2. Get past chat history
    past_messages = db.query(models.ChatMessage).filter(
        models.ChatMessage.session_id == session.id
    ).order_by(models.ChatMessage.created_at.asc()).all()
    
    history_list = []
    for msg in past_messages[:-1]: # Exclude the newly added user message
        history_list.append({
            "role": "user" if msg.sender == "user" else "assistant",
            "content": msg.message
        })

    # 3. Call AI Service to execute code and generate answer
    dataset_info = {
        "name": dataset.name,
        "row_count": dataset.row_count,
        "col_count": dataset.col_count,
        "columns": json.loads(dataset.columns_json)
    }
    
    answer_text, chart_data_json = AIService.chat_with_data(
        df=df,
        dataset_info=dataset_info,
        query=payload.message,
        history=history_list
    )

    # 4. Save assistant response in DB
    assistant_msg = models.ChatMessage(
        session_id=session.id,
        sender="assistant",
        message=answer_text,
        chart_data=chart_data_json
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return assistant_msg
