import os
import json
from typing import List, Optional
import pandas as pd
import numpy as np
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas, auth
from app.config import settings
from app.services.data_service import DataService
from app.services.ai_service import AIService
from app.services.report_service import ReportService

router = APIRouter(prefix="/datasets", tags=["Datasets"])

@router.post("/upload", response_model=schemas.DatasetResponse, status_code=status.HTTP_201_CREATED)
async def upload_dataset(
    name: Optional[str] = Form(None),
    pasted_data: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Uploads a dataset. Supports structured files (CSV, TSV, Excel, JSON), unstructured text/PDFs, and pasted data."""
    if not file and not pasted_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either a file upload or pasted text data is required."
        )

    # Prepare file metadata
    ds_name = name or (file.filename if file else "Pasted Data")
    filename = file.filename if file else f"pasted_{int(pd.Timestamp.now().timestamp())}.csv"
    
    # Save directory
    os.makedirs(settings.STORAGE_DIR, exist_ok=True)
    temp_path = os.path.join(settings.STORAGE_DIR, f"temp_{filename}")
    
    raw_content = ""
    is_unstructured = False
    
    # 1. Gather raw content
    if file:
        file_bytes = await file.read()
        file_size = len(file_bytes)
        
        # Check if PDF or text file
        ext = os.path.splitext(filename)[1].lower()
        if ext in ['.txt', '.pdf']:
            is_unstructured = True
            if ext == '.txt':
                raw_content = file_bytes.decode('utf-8', errors='ignore')
            else:
                # Basic PDF parser (or direct text read if simple)
                # For robust PDF parsing on Windows without huge heavy PDF packages,
                # we'll read it as string if we can, or send it to Gemini.
                # Let's decode bytes as latin-1 or utf-8 to extract plain text keywords
                raw_content = file_bytes.decode('latin-1', errors='ignore')
        else:
            # Save binary file directly (CSV, Excel, etc.)
            with open(temp_path, 'wb') as f:
                f.write(file_bytes)
    else:
        # It is pasted text
        raw_content = pasted_data
        file_size = len(pasted_data.encode('utf-8'))
        is_unstructured = True
        filename = f"pasted_{int(pd.Timestamp.now().timestamp())}.csv"

    # 2. Parse unstructured data via Gemini if needed
    final_path = os.path.join(settings.STORAGE_DIR, f"ds_{int(pd.Timestamp.now().timestamp())}_{filename}")
    
    if is_unstructured:
        # Call Gemini parsing to convert any text/pasted string to clean CSV format
        csv_text = AIService.parse_unstructured_data(raw_content, filename)
        # Always output as CSV
        if not final_path.endswith('.csv'):
            final_path = os.path.splitext(final_path)[0] + '.csv'
            
        with open(final_path, 'w', encoding='utf-8') as f:
            f.write(csv_text)
            
        # Delete temp file if exists
        if os.path.exists(temp_path):
            os.remove(temp_path)
    else:
        # Move temp to final path
        os.rename(temp_path, final_path)

    # 3. Load dataset into Pandas to extract structure
    try:
        df = DataService.load_dataset(final_path)
    except Exception as e:
        if os.path.exists(final_path):
            os.remove(final_path)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Could not parse data file. Ensure it is structured. Details: {str(e)}"
        )

    row_count = len(df)
    col_count = len(df.columns)
    
    if row_count == 0:
        if os.path.exists(final_path):
            os.remove(final_path)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded dataset contains zero rows."
        )

    # Extract column schema
    col_types = DataService.get_column_types(df)
    
    # Save dataset metadata to DB
    new_dataset = models.Dataset(
        user_id=current_user.id,
        name=ds_name,
        filename=os.path.basename(final_path),
        file_path=final_path,
        row_count=row_count,
        col_count=col_count,
        file_size=file_size,
        columns_json=json.dumps(col_types)
    )
    
    db.add(new_dataset)
    db.commit()
    db.refresh(new_dataset)
    
    # Format and return response
    return {
        "id": new_dataset.id,
        "name": new_dataset.name,
        "filename": new_dataset.filename,
        "row_count": new_dataset.row_count,
        "col_count": new_dataset.col_count,
        "file_size": new_dataset.file_size,
        "columns": col_types,
        "created_at": new_dataset.created_at
    }

@router.get("/", response_model=List[schemas.DatasetResponse])
def list_datasets(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Lists all datasets uploaded by the current user."""
    datasets = db.query(models.Dataset).filter(models.Dataset.user_id == current_user.id).order_by(models.Dataset.created_at.desc()).all()
    
    result = []
    for d in datasets:
        result.append({
            "id": d.id,
            "name": d.name,
            "filename": d.filename,
            "row_count": d.row_count,
            "col_count": d.col_count,
            "file_size": d.file_size,
            "columns": json.loads(d.columns_json),
            "created_at": d.created_at
        })
    return result

@router.get("/{id}", response_model=schemas.DatasetResponse)
def get_dataset(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Retrieves metadata of a specific dataset."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    return {
        "id": dataset.id,
        "name": dataset.name,
        "filename": dataset.filename,
        "row_count": dataset.row_count,
        "col_count": dataset.col_count,
        "file_size": dataset.file_size,
        "columns": json.loads(dataset.columns_json),
        "created_at": dataset.created_at
    }

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dataset(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Deletes a dataset and its associated file on disk."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    # Delete file
    if os.path.exists(dataset.file_path):
        try:
            os.remove(dataset.file_path)
        except Exception:
            pass
            
    db.delete(dataset)
    db.commit()

@router.get("/{id}/preview")
def preview_dataset(id: int, limit: int = 100, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Returns a list of rows from the dataset as a preview."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    try:
        df = DataService.load_dataset(dataset.file_path)
        # Convert numeric NaNs/Infs to None/json-compliant formats
        df_clean = df.head(limit).replace({np.nan: None, np.inf: None, -np.inf: None})
        return df_clean.to_dict(orient="records")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to preview dataset: {str(e)}")

@router.get("/{id}/quality")
def get_quality_report(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Generates and returns a detailed data quality assessment report."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    try:
        df = DataService.load_dataset(dataset.file_path)
        report = DataService.assess_quality(df)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Quality assessment failed: {str(e)}")

@router.get("/{id}/eda")
def get_eda_report(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Generates and returns detailed Exploratory Data Analysis (EDA) summary metrics."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    try:
        df = DataService.load_dataset(dataset.file_path)
        report = DataService.perform_eda(df)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"EDA generation failed: {str(e)}")

@router.get("/{id}/insights")
def get_ai_insights(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Generates AI insights and recommendations for the dataset using Gemini."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    try:
        df = DataService.load_dataset(dataset.file_path)
        quality = DataService.assess_quality(df)
        eda = DataService.perform_eda(df)
        
        # Merge structured summaries
        summary = {
            "name": dataset.name,
            "row_count": dataset.row_count,
            "col_count": dataset.col_count,
            "quality_summary": quality.get("summary", {}),
            "statistics": eda.get("statistics", {}),
            "correlation": eda.get("correlation", {})
        }
        
        insights = AIService.generate_insights(summary)
        recommendations = AIService.generate_recommendations(summary)
        
        return {
            "insights": insights,
            "recommendations": recommendations
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Insight generation failed: {str(e)}")

@router.get("/{id}/report/pdf")
def download_pdf_report(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Generates and streams a professional PDF report containing EDA, Quality, and AI Insights."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    try:
        df = DataService.load_dataset(dataset.file_path)
        quality = DataService.assess_quality(df)
        eda = DataService.perform_eda(df)
        
        summary = {
            "name": dataset.name,
            "row_count": dataset.row_count,
            "col_count": dataset.col_count,
            "quality_summary": quality.get("summary", {}),
            "statistics": eda.get("statistics", {}),
            "correlation": eda.get("correlation", {})
        }
        
        insights = AIService.generate_insights(summary)
        recommendations = AIService.generate_recommendations(summary)
        
        pdf_buffer = ReportService.generate_pdf_report(
            dataset_name=dataset.name,
            quality_summary=quality,
            eda_summary=eda,
            insights=insights,
            recommendations=recommendations
        )
        
        return StreamingResponse(
            pdf_buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=Report_{dataset.name.replace(' ', '_')}.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF report generation failed: {str(e)}")

@router.get("/{id}/report/excel")
def download_excel_report(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """Generates and streams an Excel sheet representing the cleaned dataset."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    try:
        df = DataService.load_dataset(dataset.file_path)
        excel_buffer = ReportService.generate_excel_export(df)
        
        return StreamingResponse(
            excel_buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={dataset.name.replace(' ', '_')}_Cleaned.xlsx"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Excel report generation failed: {str(e)}")
